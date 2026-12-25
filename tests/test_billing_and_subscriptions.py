"""Unit and integration tests for Razorpay 3-Tier Subscription Billing & Free Trial logic."""

import hashlib
import hmac
from datetime import datetime, timedelta, timezone
import pytest
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from backend.services.billing_service import (
    PLANS,
    RAZORPAY_WEBHOOK_SECRET,
    check_usage_limit,
    create_razorpay_subscription_link,
    get_or_initialize_user_usage,
    handle_razorpay_webhook_event,
    increment_user_invoice_usage,
    require_feature,
    verify_webhook_signature,
)
from backend.db.database import Base
from backend.db.models import UsageTracker, User


@pytest.fixture
async def test_db():
    """Create isolated in-memory SQLite database for billing tests."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async_session = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session() as session:
        yield session

    await engine.dispose()


@pytest.mark.asyncio
async def test_plans_specification_and_limits():
    """Verify all 3 plans and the 3-day free trial match exact business specs."""
    assert "trial" in PLANS
    assert "starter" in PLANS
    assert "pro" in PLANS
    assert "enterprise" in PLANS

    # Free Trial Specs: 3 days, 50 invoices, AI reconciliation only
    trial = PLANS["trial"]
    assert trial["duration_days"] == 3
    assert trial["invoice_limit"] == 50
    assert trial["price_usd"] == 0
    assert trial["features"]["ai_reconciliation"] is True
    assert trial["features"]["duplicate_review"] is False
    assert trial["features"]["merge_invoice"] is False
    assert trial["features"]["alert_system"] is False
    assert trial["features"]["email_service"] is False

    # Starter: $15/mo, 100 invoices/mo, No AI split/duplicate checks
    starter = PLANS["starter"]
    assert starter["price_usd"] == 15
    assert starter["invoice_limit"] == 100
    assert starter["features"]["ai_reconciliation"] is True
    assert starter["features"]["duplicate_review"] is False
    assert starter["features"]["ai_split"] is False
    assert starter["features"]["alert_system"] is True
    assert starter["features"]["email_service"] is True

    # Pro: $49/mo, 500 invoices/mo, Full AI features
    pro = PLANS["pro"]
    assert pro["price_usd"] == 49
    assert pro["invoice_limit"] == 500
    assert pro["features"]["ai_reconciliation"] is True
    assert pro["features"]["duplicate_review"] is True
    assert pro["features"]["merge_invoice"] is True
    assert pro["features"]["ai_split"] is True
    assert pro["features"]["alert_system"] is True

    # Enterprise: $199/mo, 5000 invoices/mo, Full AI + Auto-Ingestion
    enterprise = PLANS["enterprise"]
    assert enterprise["price_usd"] == 199
    assert enterprise["invoice_limit"] == 5000
    assert enterprise["features"]["auto_ingestion"] is True


@pytest.mark.asyncio
async def test_razorpay_subscription_creation(test_db: AsyncSession):
    """Verify subscription payment link generation for Starter, Pro, and Enterprise."""
    user = User(
        id=10,
        email="testcfo@enterprise.io",
        full_name="Sarah Connor CFO",
        country="United States",
        current_plan_id="trial",
        subscription_status="trialing",
    )
    test_db.add(user)
    await test_db.commit()
    await test_db.refresh(user)

    # 1. Pro plan link creation
    sub_res = await create_razorpay_subscription_link(
        user=user,
        plan_id="pro",
        db=test_db,
    )
    assert sub_res["status"] == "created"
    assert sub_res["plan_id"] == "pro"
    assert sub_res["amount_usd"] == 49
    assert sub_res["payment_url"].startswith("http")
    assert user.razorpay_customer_id is not None
    assert user.razorpay_subscription_id is not None


@pytest.mark.asyncio
async def test_webhook_signature_verification():
    """Verify HMAC-SHA256 signature verification according to Razorpay security standard."""
    secret = RAZORPAY_WEBHOOK_SECRET
    payload_body = b'{"event":"subscription.charged","payload":{"entity":{"id":"sub_123"}}}'
    valid_signature = hmac.new(secret.encode("utf-8"), payload_body, hashlib.sha256).hexdigest()

    assert verify_webhook_signature(payload_body, valid_signature) is True
    assert verify_webhook_signature(payload_body, "invalid_signature_xyz") is False
    assert verify_webhook_signature(payload_body, "") is False


@pytest.mark.asyncio
async def test_webhook_event_handling_and_usage_reset(test_db: AsyncSession):
    """Verify webhook resets usage and updates subscription status."""
    user = User(
        id=20,
        email="alex@fintechcorp.com",
        full_name="Alex River",
        country="United States",
        current_plan_id="trial",
        subscription_status="trialing",
    )
    test_db.add(user)
    await test_db.commit()
    await test_db.refresh(user)

    # Simulate subscription.charged webhook payload
    webhook_payload = {
        "event": "subscription.charged",
        "payload": {
            "subscription": {
                "entity": {
                    "id": "sub_charged_99812",
                    "status": "active",
                    "notes": {
                        "user_id": str(user.id),
                        "plan_id": "pro",
                    },
                }
            }
        },
    }

    result = await handle_razorpay_webhook_event("subscription.charged", webhook_payload, test_db)
    assert result["status"] == "processed"
    assert result["plan_id"] == "pro"

    # Verify user is updated to Pro with active subscription
    await test_db.refresh(user)
    assert user.current_plan_id == "pro"
    assert user.subscription_status == "active"

    # Verify active usage tracker was initialized with Pro limit (500) and 0 processed
    tracker = await get_or_initialize_user_usage(user, test_db)
    assert tracker.plan_id == "pro"
    assert tracker.invoices_limit == 500
    assert tracker.invoices_processed_count == 0


@pytest.mark.asyncio
async def test_usage_limit_enforcement_and_increment(test_db: AsyncSession):
    """Verify check_usage_limit enforces plan quotas and raises 403 on limit breach."""
    now = datetime.now(timezone.utc)
    user = User(
        id=30,
        email="david@autocfo.io",
        full_name="David CFO",
        country="United States",
        current_plan_id="starter",
        subscription_status="active",
    )
    test_db.add(user)
    await test_db.commit()
    await test_db.refresh(user)

    tracker = UsageTracker(
        user_id=user.id,
        plan_id="starter",
        billing_cycle_start=now,
        billing_cycle_end=now + timedelta(days=30),
        invoices_processed_count=99,
        invoices_limit=100,
    )
    test_db.add(tracker)
    await test_db.commit()

    # Request claims dict
    user_claims = {"id": 30, "user_id": 30, "email": user.email}

    # 1. 99/100 -> check_usage_limit should pass
    u, t = await check_usage_limit(db=test_db, current_user=user_claims)
    assert u.id == user.id

    # 2. Increment by 1 -> 100/100
    await increment_user_invoice_usage(user.id, test_db, count=1)

    # 3. 100/100 reached -> check_usage_limit must raise 403
    with pytest.raises(HTTPException) as exc_info:
        await check_usage_limit(db=test_db, current_user=user_claims)
    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "USAGE_LIMIT_EXCEEDED"


@pytest.mark.asyncio
async def test_trial_expiration_and_feature_gates(test_db: AsyncSession):
    """Verify trial duration check and feature gating restrictions."""
    now = datetime.now(timezone.utc)

    # Expired trial user
    expired_user = User(
        id=40,
        email="expired@trial.com",
        full_name="Expired User",
        country="United States",
        current_plan_id="trial",
        subscription_status="trialing",
        trial_started_at=now - timedelta(days=4),
        trial_ends_at=now - timedelta(days=1),  # Expired 1 day ago
    )
    test_db.add(expired_user)
    await test_db.commit()

    claims = {"id": 40, "user_id": 40, "email": expired_user.email}

    # Check usage limit on expired trial -> raises 403 TRIAL_EXPIRED
    with pytest.raises(HTTPException) as exc_info:
        await check_usage_limit(db=test_db, current_user=claims)
    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "TRIAL_EXPIRED"

    # Verify Free Trial user cannot access duplicate review, merge, alert system, email
    active_trial_user = User(
        id=41,
        email="active@trial.com",
        full_name="Active Trial CFO",
        country="United States",
        current_plan_id="trial",
        subscription_status="trialing",
        trial_started_at=now,
        trial_ends_at=now + timedelta(days=3),
    )
    test_db.add(active_trial_user)
    await test_db.commit()

    trial_claims = {"id": 41, "user_id": 41, "email": active_trial_user.email}

    # Duplicate review should be rejected in free trial
    dup_checker = require_feature("duplicate_review")
    with pytest.raises(HTTPException) as dup_exc:
        await dup_checker(db=test_db, current_user=trial_claims)
    assert dup_exc.value.status_code == 403
    assert dup_exc.value.detail["code"] == "FEATURE_RESTRICTED"

    # Merge invoice should be rejected in free trial
    merge_checker = require_feature("merge_invoice")
    with pytest.raises(HTTPException) as merge_exc:
        await merge_checker(db=test_db, current_user=trial_claims)
    assert merge_exc.value.status_code == 403

    # Alert system should be rejected in free trial
    alert_checker = require_feature("alert_system")
    with pytest.raises(HTTPException) as alert_exc:
        await alert_checker(db=test_db, current_user=trial_claims)
    assert alert_exc.value.status_code == 403

    # Email service should be rejected in free trial
    email_checker = require_feature("email_service")
    with pytest.raises(HTTPException) as email_exc:
        await email_checker(db=test_db, current_user=trial_claims)
    assert email_exc.value.status_code == 403


@pytest.mark.asyncio
async def test_subscription_history_tracking(test_db: AsyncSession):
    """Verify subscription history records are properly generated and tracked across billing cycles."""
    now = datetime.now(timezone.utc)
    user = User(
        id=77,
        email="history_user@synaptifi.com",
        full_name="History CFO",
        country="United States",
        current_plan_id="pro",
        subscription_status="active",
        razorpay_subscription_id="sub_rzp_mock_779911",
    )
    test_db.add(user)

    # 1. Past completed cycle
    cycle_1 = UsageTracker(
        id=101,
        user_id=77,
        plan_id="starter",
        billing_cycle_start=now - timedelta(days=60),
        billing_cycle_end=now - timedelta(days=30),
        invoices_processed_count=85,
        invoices_limit=100,
    )
    test_db.add(cycle_1)

    # 2. Current active cycle
    cycle_2 = UsageTracker(
        id=102,
        user_id=77,
        plan_id="pro",
        billing_cycle_start=now - timedelta(days=5),
        billing_cycle_end=now + timedelta(days=25),
        invoices_processed_count=142,
        invoices_limit=500,
    )
    test_db.add(cycle_2)
    await test_db.commit()

    from backend.main import get_subscription_history
    claims = {"id": 77, "user_id": 77, "email": "history_user@synaptifi.com"}

    history_resp = await get_subscription_history(db=test_db, current_user=claims)
    assert history_resp.total_count == 2
    assert len(history_resp.items) == 2

    # Verify latest cycle is Pro
    latest = history_resp.items[0]
    assert latest.plan_id == "pro"
    assert latest.plan_name == "Pro"
    assert latest.amount_usd == 49.0
    assert latest.invoices_processed_count == 142
    assert latest.invoices_limit == 500
    assert latest.status == "active"
    assert latest.payment_reference == "sub_rzp_mock_779911"

    # Verify past cycle is Starter
    past = history_resp.items[1]
    assert past.plan_id == "starter"
    assert past.plan_name == "Starter"
    assert past.amount_usd == 15.0
    assert past.invoices_processed_count == 85
    assert past.status == "completed"

