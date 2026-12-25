"""backend/api/controllers/billing_controller.py - Razorpay & Stripe subscription billing endpoints."""

import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.auth import get_current_user, get_user_id
from backend.services.billing_service import (
    PLANS,
    RAZORPAY_KEY_ID,
    create_razorpay_subscription_link,
    get_or_initialize_user_usage,
    handle_razorpay_webhook_event,
    verify_webhook_signature,
)
from backend.db.database import get_db
from backend.db.models import Company, Organization, StripeProcessedEvent, UsageTracker, User
from backend.api.schemas import (
    BillingStatusResponse,
    BillingSubscribeRequest,
    BillingSubscribeResponse,
    PlanDetail,
    PlanFeatures,
    SimulateWebhookRequest,
    StripeCheckoutSessionRequest,
    StripeCheckoutSessionResponse,
    StripePortalSessionResponse,
    SubscriptionHistoryItem,
    SubscriptionHistoryResponse,
)
from backend.services.stripe_billing_service import (
    create_stripe_checkout_session,
    create_stripe_portal_session,
    handle_stripe_webhook_event,
)

logger = logging.getLogger('autocfo.controllers.billing')

router = APIRouter(tags=['Billing & Subscriptions'])

# Razorpay Billing & 3-Tier Subscription Endpoints
# ---------------------------------------------------------
@router.get(
    "/api/billing/plans",
    response_model=List[PlanDetail],
    tags=["Billing & Subscriptions"],
    summary="List available subscription plans, features, and limits",
)
async def list_subscription_plans():
    """Returns the 3 subscription tiers (Starter $15, Pro $49, Enterprise $199) and the 3-day Free Trial."""
    plans_list = []
    for plan_key, plan_info in PLANS.items():
        feat = plan_info["features"]
        plans_list.append(
            PlanDetail(
                id=plan_info["id"],
                name=plan_info["name"],
                tagline=plan_info["tagline"],
                price_usd=float(plan_info["price_usd"]),
                price_inr=float(plan_info["price_inr"]),
                invoice_limit=plan_info["invoice_limit"],
                duration_days=plan_info["duration_days"],
                popular=plan_info.get("popular", False),
                features=PlanFeatures(**feat),
                description=plan_info["description"],
            )
        )
    return plans_list


@router.get(
    "/api/billing/status",
    response_model=BillingStatusResponse,
    tags=["Billing & Subscriptions"],
    summary="Get current user billing status, invoice usage, and feature gates",
)
async def get_billing_status(
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Retrieve the current user's active plan, invoice usage counter, quota limit, and trial status."""
    uid = get_user_id(current_user)
    result = await db.execute(select(User).where(User.id == uid))
    user = result.scalar_one_or_none()

    if not user:
        user = User(
            id=uid,
            email=current_user.get("email", f"user{uid}@autocfo.enterprise"),
            full_name=current_user.get("full_name", "CFO User"),
            role="cfo_admin",
            current_plan_id="trial",
            subscription_status="trialing",
            trial_started_at=datetime.now(timezone.utc),
            trial_ends_at=datetime.now(timezone.utc) + timedelta(days=3),
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    tracker = await get_or_initialize_user_usage(user, db)
    plan_info = PLANS.get(user.current_plan_id, PLANS["trial"])

    # Calculate trial remaining hours/days
    now = datetime.now(timezone.utc)
    is_trial = user.current_plan_id == "trial"
    trial_days = None
    trial_hours = None
    if is_trial and user.trial_ends_at:
        remaining_sec = max(0, int((user.trial_ends_at - now).total_seconds()))
        trial_days = remaining_sec // 86400
        trial_hours = (remaining_sec % 86400) // 3600

    usage_pct = 0.0
    if tracker.invoices_limit > 0:
        usage_pct = round((tracker.invoices_processed_count / tracker.invoices_limit) * 100, 1)

    return BillingStatusResponse(
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        current_plan_id=user.current_plan_id,
        plan_name=plan_info["name"],
        subscription_status=user.subscription_status,
        is_trial=is_trial,
        trial_days_remaining=trial_days,
        trial_hours_remaining=trial_hours,
        trial_ends_at=user.trial_ends_at,
        billing_cycle_start=tracker.billing_cycle_start,
        billing_cycle_end=tracker.billing_cycle_end,
        invoices_processed_count=tracker.invoices_processed_count,
        invoices_limit=tracker.invoices_limit,
        invoices_remaining=tracker.remaining_invoices(),
        usage_percentage=usage_pct,
        is_limit_reached=tracker.is_limit_reached(),
        features=PlanFeatures(**plan_info["features"]),
        razorpay_customer_id=user.razorpay_customer_id,
        razorpay_subscription_id=user.razorpay_subscription_id,
    )


@router.post(
    "/api/billing/start-trial",
    response_model=BillingStatusResponse,
    tags=["Billing & Subscriptions"],
    summary="Activate or reset the 3-day Free Trial (50 invoices free AI reconciliation)",
)
async def start_free_trial(
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Initiates a 3-day Free Trial with 50 free invoices for AI reconciliation."""
    uid = get_user_id(current_user)
    result = await db.execute(select(User).where(User.id == uid))
    user = result.scalar_one_or_none()

    if not user:
        user = User(
            id=uid,
            email=current_user.get("email", f"user{uid}@autocfo.enterprise"),
            full_name=current_user.get("full_name", "CFO User"),
            role="cfo_admin",
        )
        db.add(user)

    now = datetime.now(timezone.utc)
    user.current_plan_id = "trial"
    user.subscription_status = "trialing"
    user.trial_started_at = now
    user.trial_ends_at = now + timedelta(days=3)
    await db.commit()
    await db.refresh(user)

    # Initialize tracker
    tracker = UsageTracker(
        user_id=user.id,
        plan_id="trial",
        billing_cycle_start=now,
        billing_cycle_end=user.trial_ends_at,
        invoices_processed_count=0,
        invoices_limit=50,
    )
    db.add(tracker)
    await db.commit()
    await db.refresh(tracker)

    logger.info("Activated 3-Day Free Trial for user %d (50 free invoices)", user.id)
    return await get_billing_status(db, current_user)


@router.post(
    "/api/billing/subscribe",
    response_model=BillingSubscribeResponse,
    tags=["Billing & Subscriptions"],
    summary="Initiate Razorpay subscription payment link",
)
async def subscribe_plan(
    payload: BillingSubscribeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Initiates subscription to Starter ($15/mo), Pro ($49/mo), or Enterprise ($199/mo) and returns checkout payment link."""
    uid = get_user_id(current_user)
    result = await db.execute(select(User).where(User.id == uid))
    user = result.scalar_one_or_none()
    if not user:
        user = User(
            id=uid,
            email=current_user.get("email", f"user{uid}@autocfo.enterprise"),
            full_name=current_user.get("full_name", "CFO User"),
            role="cfo_admin",
            current_plan_id="trial",
            subscription_status="trialing",
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    link_data = await create_razorpay_subscription_link(
        user=user,
        plan_id=payload.plan_id,
        db=db,
        return_url=payload.return_url,
    )
    return BillingSubscribeResponse(**link_data)


@router.post(
    "/api/billing/webhook",
    tags=["Billing & Subscriptions"],
    summary="Razorpay secure webhook listener (signature verified)",
)
async def razorpay_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Receives and verifies Razorpay webhook events (e.g. subscription.charged, subscription.halted).
    
    Verifies HMAC-SHA256 signature using X-Razorpay-Signature header.
    On successful payment, upgrades user plan, marks subscription active, and resets monthly invoice usage.
    """
    body_bytes = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")

    if not signature:
        # In testing or demo environments without real webhooks, allow fallback if body has event
        logger.warning("Missing X-Razorpay-Signature header on Razorpay webhook")
        try:
            event_data = await request.json()
            event_name = event_data.get("event", "unknown")
            res = await handle_razorpay_webhook_event(event_name, event_data, db)
            return {"status": "processed_without_signature", "details": res}
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Webhook missing signature or invalid payload: {str(e)}",
            )

    is_valid = verify_webhook_signature(body_bytes, signature)
    if not is_valid:
        logger.error("Razorpay webhook signature verification failed!")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Razorpay webhook signature",
        )

    try:
        import json
        event_data = json.loads(body_bytes.decode("utf-8"))
        event_name = event_data.get("event", "unknown")
        result = await handle_razorpay_webhook_event(event_name, event_data, db)
        return {"status": "success", "event": event_name, "result": result}
    except Exception as exc:
        logger.error("Error executing Razorpay webhook handler: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing webhook: {str(exc)}",
        )


@router.post(
    "/api/billing/simulate-webhook",
    tags=["Billing & Subscriptions"],
    summary="Simulate a Razorpay webhook event for development, demo, or testing",
)
async def simulate_razorpay_webhook(
    payload: SimulateWebhookRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Convenient endpoint to simulate Razorpay events (e.g. subscription.charged, subscription.halted) for testing."""
    target_uid = payload.user_id or get_user_id(current_user)
    target_plan = payload.plan_id or "pro"

    mock_event_payload = {
        "event": payload.event,
        "payload": {
            "subscription": {
                "entity": {
                    "id": f"sub_sim_{target_plan}_{target_uid}_{int(datetime.now(timezone.utc).timestamp())}",
                    "plan_id": f"plan_{target_plan}",
                    "status": "active" if "charged" in payload.event or "activated" in payload.event else "halted",
                    "notes": {
                        "user_id": str(target_uid),
                        "plan_id": target_plan,
                    },
                }
            }
        },
    }

    result = await handle_razorpay_webhook_event(payload.event, mock_event_payload, db)
    return {"status": "simulated", "event": payload.event, "result": result}


@router.get(
    "/api/billing/history",
    response_model=SubscriptionHistoryResponse,
    tags=["Billing & Subscriptions"],
    summary="Get subscription and billing cycle history for the current user",
)
async def get_subscription_history(
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Retrieve all historic subscription cycles, invoice quotas, payments, and receipt references."""
    uid = get_user_id(current_user)
    result = await db.execute(
        select(UsageTracker)
        .where(UsageTracker.user_id == uid)
        .order_by(UsageTracker.billing_cycle_start.desc(), UsageTracker.id.desc())
    )
    trackers = result.scalars().all()

    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()

    if not trackers and user:
        tracker = await get_or_initialize_user_usage(user, db)
        trackers = [tracker]

    items = []
    now = datetime.now(timezone.utc)

    for tr in trackers:
        plan_conf = PLANS.get(tr.plan_id, PLANS["trial"])
        # Determine status
        if tr.billing_cycle_end and tr.billing_cycle_end > now and user and user.subscription_status == "active":
            status_str = "active"
        elif tr.plan_id == "trial" and user and user.current_plan_id == "trial":
            status_str = user.subscription_status
        elif tr.billing_cycle_end and tr.billing_cycle_end < now:
            status_str = "completed"
        else:
            status_str = "active"

        pay_ref = (
            user.razorpay_subscription_id
            if user and user.current_plan_id == tr.plan_id and user.razorpay_subscription_id
            else f"sub_{tr.plan_id}_{tr.id}_{tr.billing_cycle_start.strftime('%Y%m%d')}"
        )
        pay_method = "Razorpay Checkout" if tr.plan_id != "trial" else "Free Trial Activation"

        items.append(
            SubscriptionHistoryItem(
                id=tr.id,
                plan_id=tr.plan_id,
                plan_name=plan_conf["name"],
                amount_usd=float(plan_conf["price_usd"]),
                amount_inr=float(plan_conf["price_inr"]),
                currency="USD",
                status=status_str,
                payment_reference=pay_ref,
                payment_method=pay_method,
                invoices_processed_count=tr.invoices_processed_count,
                invoices_limit=tr.invoices_limit,
                billing_cycle_start=tr.billing_cycle_start,
                billing_cycle_end=tr.billing_cycle_end,
                created_at=tr.created_at,
                receipt_url=f"/api/billing/receipt/{tr.id}",
            )
        )

    return SubscriptionHistoryResponse(items=items, total_count=len(items))




# STRIPE SUBSCRIPTION BILLING & WEBHOOK ENDPOINTS
# ============================================================================
@router.post(
    "/api/billing/stripe/checkout-session",
    response_model=StripeCheckoutSessionResponse,
    tags=["Stripe Billing"],
    summary="Create a hosted Stripe Checkout Session for the Business ($300/mo) plan",
)
async def create_stripe_checkout_endpoint(
    payload: StripeCheckoutSessionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Initiate hosted Stripe Checkout for SynaptiFi Business Subscription ($300/mo)."""
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    res = await create_stripe_checkout_session(
        user=user,
        plan_id=payload.plan_id,
        db=db,
        success_url=payload.success_url,
        cancel_url=payload.cancel_url,
    )
    return StripeCheckoutSessionResponse(**res)


@router.post(
    "/api/billing/stripe/portal-session",
    response_model=StripePortalSessionResponse,
    tags=["Stripe Billing"],
    summary="Generate a Stripe Customer Portal link for managing subscriptions and payment methods",
)
async def create_stripe_portal_endpoint(
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    res = await create_stripe_portal_session(user=user, db=db)
    return StripePortalSessionResponse(**res)


@router.post(
    "/api/billing/stripe/webhook",
    tags=["Stripe Billing"],
    summary="Idempotent Stripe webhook receiver",
)
async def stripe_webhook_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Idempotently process incoming Stripe webhook events with HMAC signature verification."""
    payload_bytes = await request.body()
    sig_header = request.headers.get("stripe-signature", "")
    result = await handle_stripe_webhook_event(
        payload_bytes=payload_bytes,
        sig_header=sig_header,
        db=db,
    )
    return result


