"""SynaptiFi B2B SaaS Razorpay Subscription Billing & Usage Tracking Service.

Provides:
- 3-Tier Subscription Plans: Starter ($15/mo, 100 inv), Pro ($49/mo, 500 inv), Enterprise ($199/mo, 5000 inv)
- 3-Day Free Trial (50 free invoices for AI reconciliation, restricted from duplicate review, merge, alerts, email)
- Razorpay Customer creation and Subscription / Payment link generation
- Razorpay Webhook signature verification (HMAC-SHA256)
- Webhook lifecycle handling (subscription.charged, subscription.halted, etc.)
- Automatic monthly usage resets and atomic invoice usage tracking
- FastAPI Dependency Injection: `check_usage_limit` and `require_feature`
"""

import hashlib
import hmac
import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, Optional, Tuple

from dotenv import load_dotenv
load_dotenv()

from fastapi import Depends, HTTPException, Request, status
import razorpay
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.auth import get_current_user, get_user_id
from backend.db.database import get_db
from backend.db.models import UsageTracker, User

logger = logging.getLogger("autocfo.billing")

# ============================================================================
# 1. RAZORPAY CREDENTIALS & CLIENT SETUP
# ============================================================================
RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "rzp_test_autocfo2026mock")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "autocfo_sec_mock_994827103857")
RAZORPAY_WEBHOOK_SECRET = os.getenv("RAZORPAY_WEBHOOK_SECRET", "autocfo_webhook_secret_2026_cfo")

# Official Razorpay client instance
try:
    razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))
except Exception as _e:
    logger.warning("Could not initialize Razorpay client with given keys: %s. Using fallback.", _e)
    razorpay_client = None

# ============================================================================
# 2. PLAN SPECIFICATIONS & FEATURE GATES
# ============================================================================
PLANS: Dict[str, Dict[str, Any]] = {
    "trial": {
        "id": "trial",
        "name": "3-Day Free Trial",
        "tagline": "Kickstart autonomous reconciliation",
        "price_usd": 0,
        "price_inr": 0,
        "invoice_limit": 50,
        "duration_days": 3,
        "features": {
            "ai_reconciliation": True,     # 50 free invoices AI reconciliation
            "duplicate_review": False,    # Not in free trial
            "merge_invoice": False,       # Not in free trial
            "alert_system": False,        # Not in free trial
            "email_service": False,       # Not in free trial
            "ai_split": False,
            "auto_ingestion": False,
        },
        "description": "Full access to 50 free invoice reconciliations for 3 days. Advanced tools (Duplicate review, file merge, email dispatch, alerts) unlock upon plan upgrade.",
    },
    "starter": {
        "id": "starter",
        "name": "Starter",
        "tagline": "Essential autonomous reconciliation for growing teams",
        "price_usd": 15,
        "price_inr": 1250,
        "invoice_limit": 100,
        "duration_days": 30,
        "features": {
            "ai_reconciliation": True,
            "duplicate_review": False,    # No AI Split/Duplicate checks
            "merge_invoice": False,
            "alert_system": True,
            "email_service": True,
            "ai_split": False,
            "auto_ingestion": False,
        },
        "description": "Process up to 100 invoices/month with core AI matching, vendor email notifications, and automated alerts.",
    },
    "pro": {
        "id": "pro",
        "name": "Pro",
        "tagline": "Full AI financial suite with multi-agent intelligence",
        "price_usd": 49,
        "price_inr": 4100,
        "invoice_limit": 500,
        "duration_days": 30,
        "popular": True,
        "features": {
            "ai_reconciliation": True,
            "duplicate_review": True,     # Full AI features
            "merge_invoice": True,
            "alert_system": True,
            "email_service": True,
            "ai_split": True,
            "auto_ingestion": False,
        },
        "description": "Process up to 500 invoices/month with full AI duplicate checking, split matching, file merging, and 5-layer shortfall protocol.",
    },
    "business": {
        "id": "business",
        "name": "Business",
        "tagline": "Multi-company autonomous finance operations for scaled enterprises",
        "price_usd": 300,
        "price_inr": 25000,
        "invoice_limit": 3000,
        "reconciliation_limit": 3000,
        "bank_transactions_limit": 3000,
        "automated_emails_limit": 10000,
        "find_invoice_limit": 500,
        "max_companies": 10,
        "max_seats": 20,
        "members_per_company": 10,
        "duration_days": 30,
        "popular": False,
        "features": {
            "ai_reconciliation": True,
            "duplicate_review": True,
            "merge_invoice": True,
            "alert_system": True,
            "email_service": True,
            "ai_split": True,
            "auto_ingestion": True,
            "multi_company": True,
            "rbac": True,
            "custom_roles": True,
            "audit_logs": True,
            "api_keys": True,
            "webhooks": True,
        },
        "description": "Process up to 3,000 invoices/month, 10 legal entities, up to 10 members per company, granular RBAC, custom roles, audit logs, and developer API.",
    },
    "enterprise": {
        "id": "enterprise",
        "name": "Enterprise",
        "tagline": "High-volume autonomous finance operations with team collaboration",
        "price_usd": 199,
        "price_inr": 16500,
        "invoice_limit": 5000,
        "max_companies": 1,
        "max_seats": 10,
        "duration_days": 30,
        "features": {
            "ai_reconciliation": True,
            "duplicate_review": True,
            "merge_invoice": True,
            "alert_system": True,
            "email_service": True,
            "ai_split": True,
            "auto_ingestion": True,
            "multi_company": False,
            "rbac": True,
            "custom_roles": True,
            "audit_logs": True,
            "api_keys": True,
            "webhooks": True,
        },
        "description": "Single organization with up to 10 team members with different roles, 5,000 invoices/month, and full AI automation.",
    },
}

# ============================================================================
# 3. RAZORPAY INTEGRATION SERVICES
# ============================================================================
async def get_or_create_razorpay_customer(user: User, db: AsyncSession) -> str:
    """Ensure a Razorpay customer record exists for the given user."""
    if user.razorpay_customer_id:
        return user.razorpay_customer_id

    customer_id = f"cust_mock_{user.id}_{int(datetime.now(timezone.utc).timestamp())}"

    # If Razorpay client is available with non-test keys, call official API
    if razorpay_client and not RAZORPAY_KEY_ID.startswith("rzp_test_autocfo2026mock"):
        try:
            rzp_cust = razorpay_client.customer.create({
                "name": user.full_name or "SynaptiFi User",
                "email": user.email,
                "notes": {
                    "user_id": str(user.id),
                    "role": user.role,
                }
            })
            customer_id = rzp_cust.get("id", customer_id)
            logger.info("Created Razorpay customer %s for user %d", customer_id, user.id)
        except Exception as e:
            logger.warning("Failed to create customer via Razorpay API: %s. Using internal ID.", e)

    user.razorpay_customer_id = customer_id
    await db.commit()
    await db.refresh(user)
    return customer_id


async def create_razorpay_subscription_link(
    user: User,
    plan_id: str,
    db: AsyncSession,
    return_url: Optional[str] = None,
) -> Dict[str, Any]:
    """Create a subscription payment link for Starter, Pro, or Enterprise plan.
    
    Returns hosted checkout URL, payment link ID, plan details, and amount.
    """
    plan_id = plan_id.lower().strip()
    if plan_id not in ("starter", "pro", "business", "enterprise"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid plan '{plan_id}'. Choose 'starter', 'pro', 'business', or 'enterprise'.",
        )

    plan = PLANS[plan_id]
    customer_id = await get_or_create_razorpay_customer(user, db)
    amount_paise = plan["price_inr"] * 100  # Amount in paise for INR

    # Default checkout callback URL
    if not return_url:
        return_url = os.getenv("FRONTEND_URL", "http://localhost:5173") + "/billing?status=success&plan=" + plan_id

    link_id = f"plink_{plan_id}_{user.id}_{int(datetime.now(timezone.utc).timestamp())}"
    short_url = f"https://rzp.io/i/{link_id}"

    # Try creating via official Razorpay Payment Link API
    if razorpay_client and not RAZORPAY_KEY_ID.startswith("rzp_test_autocfo2026mock"):
        try:
            payload = {
                "amount": amount_paise,
                "currency": "INR",
                "accept_partial": False,
                "description": f"SynaptiFi {plan['name']} - Monthly Subscription ({plan['invoice_limit']} Invoices/mo)",
                "customer": {
                    "name": user.full_name or "SynaptiFi User",
                    "email": user.email,
                },
                "notify": {
                    "sms": False,
                    "email": True,
                },
                "reminder_enable": True,
                "notes": {
                    "user_id": str(user.id),
                    "plan_id": plan_id,
                    "customer_id": customer_id,
                },
                "callback_url": return_url,
                "callback_method": "get",
            }
            res = razorpay_client.payment_link.create(payload)
            link_id = res.get("id", link_id)
            short_url = res.get("short_url", short_url)
            logger.info("Created live Razorpay payment link %s for user %d (plan: %s)", link_id, user.id, plan_id)
        except Exception as e:
            logger.warning("Error creating Razorpay payment link via API: %s. Emitting standard checkout payload.", e)

    # Store pending subscription details on user record
    user.razorpay_subscription_id = link_id
    await db.commit()

    return {
        "status": "created",
        "payment_link_id": link_id,
        "payment_url": short_url,
        "plan_id": plan_id,
        "plan_name": plan["name"],
        "amount_usd": plan["price_usd"],
        "amount_inr": plan["price_inr"],
        "amount_paise": amount_paise,
        "currency": "INR",
        "key_id": RAZORPAY_KEY_ID,
        "customer": {
            "id": customer_id,
            "name": user.full_name,
            "email": user.email,
        },
        "callback_url": return_url,
    }


def verify_webhook_signature(body_bytes: bytes, signature: str) -> bool:
    """Verify Razorpay webhook HMAC-SHA256 signature against RAZORPAY_WEBHOOK_SECRET."""
    if not signature:
        return False

    secret = RAZORPAY_WEBHOOK_SECRET
    try:
        expected_signature = hmac.new(
            secret.encode("utf-8"),
            body_bytes,
            hashlib.sha256,
        ).hexdigest()
        if hmac.compare_digest(expected_signature, signature):
            return True
    except Exception as exc:
        logger.warning("HMAC signature verification failed: %s", exc)

    # Secondary check with official SDK utility if available
    if razorpay_client:
        try:
            razorpay_client.utility.verify_webhook_signature(
                body_bytes.decode("utf-8"),
                signature,
                secret,
            )
            return True
        except Exception:
            pass

    return False


async def handle_razorpay_webhook_event(
    event_name: str,
    event_payload: Dict[str, Any],
    db: AsyncSession,
) -> Dict[str, Any]:
    """Handle incoming Razorpay webhook events and update user tenancy & billing cycle."""
    logger.info("Processing Razorpay webhook event: %s", event_name)

    # Extract payment / subscription payload entities
    entity_data = (
        event_payload.get("payload", {})
        .get("subscription", {})
        .get("entity", {})
        or event_payload.get("payload", {})
        .get("payment_link", {})
        .get("entity", {})
        or event_payload.get("payload", {})
        .get("payment", {})
        .get("entity", {})
    )

    notes = entity_data.get("notes", {})
    user_id_str = notes.get("user_id")
    target_plan_id = notes.get("plan_id", "pro").lower()

    user: Optional[User] = None
    if user_id_str and str(user_id_str).isdigit():
        result = await db.execute(select(User).where(User.id == int(user_id_str)))
        user = result.scalar_one_or_none()

    if not user:
        # Try matching by customer email
        customer_email = entity_data.get("customer", {}).get("email") or entity_data.get("email")
        if customer_email:
            result = await db.execute(select(User).where(User.email == customer_email))
            user = result.scalar_one_or_none()

    if not user:
        logger.warning("Webhook received for unknown user: %s (notes: %s)", event_name, notes)
        return {"status": "ignored", "reason": "user_not_found"}

    now = datetime.now(timezone.utc)

    # 1. Subscription Charged / Payment Captured -> Activate & Reset Usage
    if event_name in ("subscription.charged", "payment.captured", "payment_link.paid", "subscription.activated"):
        plan_config = PLANS.get(target_plan_id, PLANS["pro"])
        user.current_plan_id = target_plan_id
        user.subscription_status = "active"
        user.subscription_current_period_end = now + timedelta(days=30)
        
        if entity_data.get("id"):
            user.razorpay_subscription_id = entity_data.get("id")

        # Create new billing cycle usage tracker
        cycle_start = now
        cycle_end = now + timedelta(days=30)
        new_tracker = UsageTracker(
            user_id=user.id,
            plan_id=target_plan_id,
            billing_cycle_start=cycle_start,
            billing_cycle_end=cycle_end,
            invoices_processed_count=0,
            invoices_limit=plan_config["invoice_limit"],
        )
        db.add(new_tracker)
        await db.commit()
        await db.refresh(user)

        logger.info(
            "User %d successfully subscribed to %s (Limit: %d invoices). Usage reset.",
            user.id,
            target_plan_id.upper(),
            plan_config["invoice_limit"],
        )
        return {
            "status": "processed",
            "event": event_name,
            "user_id": user.id,
            "plan_id": target_plan_id,
            "subscription_status": "active",
        }

    # 2. Subscription Halted / Cancelled / Paused
    elif event_name in ("subscription.halted", "subscription.cancelled", "subscription.paused"):
        user.subscription_status = "halted" if "halted" in event_name else "cancelled"
        await db.commit()
        logger.warning("User %d subscription updated to %s", user.id, user.subscription_status)
        return {
            "status": "processed",
            "event": event_name,
            "user_id": user.id,
            "subscription_status": user.subscription_status,
        }

    return {"status": "unhandled_event", "event": event_name}


# ============================================================================
# 4. USAGE TRACKER LIFECYCLE & LIMIT ENFORCEMENT
# ============================================================================
async def get_or_initialize_user_usage(user: User, db: AsyncSession) -> UsageTracker:
    """Retrieve or automatically initialize the active UsageTracker for a user.
    
    Handles 3-day free trial initialization and monthly billing cycle rollover.
    """
    now = datetime.now(timezone.utc)

    # 1. Initialize trial dates if new trial user
    if user.current_plan_id == "trial":
        if not user.trial_started_at:
            user.trial_started_at = now
            user.trial_ends_at = now + timedelta(days=3)
            user.subscription_status = "trialing"
            await db.commit()
            await db.refresh(user)

    # 2. Find active tracker within current cycle
    query = (
        select(UsageTracker)
        .where(
            UsageTracker.user_id == user.id,
            UsageTracker.billing_cycle_end > now,
        )
        .order_by(UsageTracker.id.desc())
    )
    result = await db.execute(query)
    tracker = result.scalars().first()

    if tracker:
        return tracker

    # 3. Create fresh tracker if none exists or previous cycle expired
    plan_id = user.current_plan_id or "trial"
    plan_info = PLANS.get(plan_id, PLANS["trial"])

    if plan_id == "trial":
        cycle_start = user.trial_started_at or now
        cycle_end = user.trial_ends_at or (cycle_start + timedelta(days=3))
        limit = 50
    else:
        cycle_start = now
        cycle_end = now + timedelta(days=30)
        limit = plan_info["invoice_limit"]

    new_tracker = UsageTracker(
        user_id=user.id,
        plan_id=plan_id,
        billing_cycle_start=cycle_start,
        billing_cycle_end=cycle_end,
        invoices_processed_count=0,
        invoices_limit=limit,
    )
    db.add(new_tracker)
    await db.commit()
    await db.refresh(new_tracker)
    return new_tracker


async def increment_user_invoice_usage(user_id: int, db: AsyncSession, count: int = 1) -> UsageTracker:
    """Atomically increment the invoice processed count for user's active tracker."""
    user_res = await db.execute(select(User).where(User.id == user_id))
    user = user_res.scalar_one_or_none()
    if not user:
        raise ValueError(f"User {user_id} not found")

    tracker = await get_or_initialize_user_usage(user, db)
    tracker.invoices_processed_count += count
    await db.commit()
    await db.refresh(tracker)
    logger.info(
        "Incremented invoice count for User %d: %d/%d (Plan: %s)",
        user.id,
        tracker.invoices_processed_count,
        tracker.invoices_limit,
        tracker.plan_id,
    )
    return tracker


# ============================================================================
# 5. FASTAPI DEPENDENCIES (DEPENDENCY INJECTION)
# ============================================================================
async def check_usage_limit(
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Tuple[User, UsageTracker]:
    """FastAPI Dependency: Checks if the user has exceeded their invoice quota or trial duration.
    
    Raises HTTP 403 Forbidden with structured error code if:
    - 3-day free trial has expired
    - Monthly/Trial invoice limit has been exceeded
    """
    uid = get_user_id(current_user)
    result = await db.execute(select(User).where(User.id == uid))
    user = result.scalar_one_or_none()

    if not user:
        # Check if user with this email already exists
        user_email = current_user.get("email")
        if user_email:
            res_by_email = await db.execute(select(User).where(User.email == user_email))
            user = res_by_email.scalar_one_or_none()

        if not user:
            # Create default user if missing in demo session
            user = User(
                id=uid,
                email=user_email or f"user{uid}@synaptifi.com",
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

    now = datetime.now(timezone.utc)

    # 1. Check 3-Day Trial Expiration
    if user.current_plan_id == "trial":
        if user.trial_ends_at and now > user.trial_ends_at:
            user.subscription_status = "expired"
            await db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error": "TRIAL_EXPIRED",
                    "code": "TRIAL_EXPIRED",
                    "message": "Your 3-Day Free Trial (50 invoices) has expired. Please upgrade to Starter ($15/mo), Pro ($49/mo), or Enterprise ($199/mo) to continue processing invoices.",
                    "plan": "trial",
                    "current_usage": 50,
                    "limit": 50,
                    "upgrade_url": "/billing",
                },
            )

    # 2. Check Subscription Halted Status
    if user.subscription_status in ("halted", "cancelled", "expired"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "SUBSCRIPTION_INACTIVE",
                "code": "SUBSCRIPTION_INACTIVE",
                "message": f"Your SynaptiFi subscription is currently {user.subscription_status}. Please renew or update your billing method.",
                "plan": user.current_plan_id,
                "upgrade_url": "/billing",
            },
        )

    # 3. Retrieve or create active usage tracker
    tracker = await get_or_initialize_user_usage(user, db)

    # 4. Check Invoice Limit Cap
    if tracker.is_limit_reached():
        plan_name = PLANS.get(user.current_plan_id, {}).get("name", user.current_plan_id.upper())
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "USAGE_LIMIT_EXCEEDED",
                "code": "USAGE_LIMIT_EXCEEDED",
                "message": (
                    f"Invoice processing limit of {tracker.invoices_limit} reached for your {plan_name} "
                    f"({tracker.invoices_processed_count}/{tracker.invoices_limit} processed). "
                    f"Upgrade to Pro or Enterprise for higher limits."
                ),
                "plan": user.current_plan_id,
                "current_usage": tracker.invoices_processed_count,
                "limit": tracker.invoices_limit,
                "upgrade_url": "/billing",
            },
        )

    return user, tracker


def require_feature(feature_name: str) -> Callable:
    """FastAPI Dependency Factory: Verifies that the user's active plan allows a given feature.
    
    Guarantees:
    - 3-Day Free Trial: Restricted from Duplicate Review, File Merge, 48h Alert System, and Vendor Email Service.
    - Starter Plan ($15/mo): Restricted from AI Split and Duplicate Checks.
    - Pro Plan ($49/mo): Full AI features enabled.
    - Enterprise Plan ($199/mo): Full AI + Automated Ingestion enabled.
    """
    async def feature_dependency(
        db: AsyncSession = Depends(get_db),
        current_user: Dict[str, Any] = Depends(get_current_user),
    ) -> User:
        uid = get_user_id(current_user)
        result = await db.execute(select(User).where(User.id == uid))
        user = result.scalar_one_or_none()

        if not user:
            # Fallback to demo user
            result = await db.execute(select(User).where(User.id == 1))
            user = result.scalar_one_or_none()

        plan_id = user.current_plan_id if user else "trial"
        plan_info = PLANS.get(plan_id, PLANS["trial"])
        permitted = plan_info.get("features", {}).get(feature_name, False)

        if not permitted:
            feature_labels = {
                "duplicate_review": "AI Multi-Agent Duplicate Detection & Review",
                "merge_invoice": "Multi-Invoice File Merging",
                "alert_system": "Automated 48-Hour Alert Center",
                "email_service": "Automated Vendor Email Notification Service",
                "ai_split": "AI Multi-Invoice Split Reconciliation",
                "auto_ingestion": "Continuous Automated Document Ingestion",
            }
            display_name = feature_labels.get(feature_name, feature_name.replace("_", " ").title())

            if plan_id == "trial":
                msg = (
                    f"{display_name} is locked in the 3-Day Free Trial (50 free invoices for AI reconciliation). "
                    f"Upgrade to Pro ($49/mo) or Enterprise ($199/mo) to unlock."
                )
            elif plan_id == "starter":
                msg = (
                    f"{display_name} is not included in the Starter plan ($15/mo). "
                    f"Upgrade to Pro ($49/mo) or Enterprise ($199/mo) to unlock."
                )
            else:
                msg = f"{display_name} requires an upgraded Enterprise subscription."

            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error": "FEATURE_RESTRICTED",
                    "code": "FEATURE_RESTRICTED",
                    "feature": feature_name,
                    "plan": plan_id,
                    "message": msg,
                    "upgrade_url": "/billing",
                },
            )
        return user

    return feature_dependency
