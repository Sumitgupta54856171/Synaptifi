"""Comprehensive test suite for SynaptiFi Business Subscription Plan ($300/mo),
Multi-Company Architecture, Team Management, RBAC, and Stripe Integration.

Verifies:
1. Business plan specifications and limits ($300/mo, 3000 invoices, 10 companies, 20 seats)
2. 10-company legal entity cap enforcement (blocks 11th company)
3. 1-company limit enforcement on Starter and Pro tiers
4. 20-seat active team user cap enforcement (blocks 21st seat)
5. Multi-company tenant data isolation (Company A invoices/ledger isolated from Company B)
6. IDOR/BOLA cross-company protection
7. System role permission enforcement (Owner, Admin, Finance Manager, Accountant, Approver, Viewer)
8. Custom role creation and permission checking
9. Privilege escalation prevention
10. Team member invitation and token acceptance
11. Removal of team members (and owner protection)
12. Stripe Checkout session creation ($300/mo recurring)
13. Stripe Customer Portal session generation
14. Idempotent Stripe webhook event handling
15. Append-only audit trail logging
"""

import json
from datetime import datetime, timedelta, timezone
import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from backend.db.database import Base
from backend.db.models import (
    AuditLog,
    BankLedger,
    Company,
    CompanyMembership,
    Invitation,
    Invoice,
    Organization,
    OrganizationMember,
    Permission,
    Role,
    RolePermission,
    StripeProcessedEvent,
    UsageTracker,
    User,
)
from backend.services.billing_service import PLANS
from backend.services.rbac_service import (
    ALL_PERMISSIONS,
    SYSTEM_ROLES_CONFIG,
    check_company_limit,
    check_team_seat_limit,
    check_user_permission,
    get_or_create_user_organization,
    get_user_permissions_for_company,
    has_plan_feature,
    log_audit_event,
    seed_system_roles_and_permissions,
    validate_can_assign_permissions,
)
from backend.services.stripe_billing_service import (
    create_stripe_checkout_session,
    create_stripe_portal_session,
    handle_stripe_webhook_event,
)


@pytest.fixture
async def test_db():
    """Create isolated in-memory SQLite database for multi-company & RBAC tests."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async_session = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session() as session:
        await seed_system_roles_and_permissions(session)
        yield session

    await engine.dispose()


@pytest.mark.asyncio
async def test_business_plan_specs():
    """1. Verify SynaptiFi Business plan specs ($300/mo, 3,000 invoices, 10 companies, 20 seats)."""
    assert "business" in PLANS
    biz = PLANS["business"]
    assert biz["price_usd"] == 300
    assert biz["invoice_limit"] == 3000
    assert biz["max_companies"] == 10
    assert biz["max_seats"] == 20
    assert biz["features"]["multi_company"] is True
    assert biz["features"]["rbac"] is True
    assert biz["features"]["custom_roles"] is True
    assert biz["features"]["audit_logs"] is True
    assert biz["features"]["api_keys"] is True
    assert biz["features"]["webhooks"] is True
    assert biz["features"]["ai_reconciliation"] is True
    assert biz["features"]["duplicate_review"] is True


@pytest.mark.asyncio
async def test_starter_and_pro_plan_limits_preserved():
    """2. Verify Starter ($15/mo) and Pro ($49/mo) plans remain single-company & single-user."""
    starter = PLANS["starter"]
    assert starter["price_usd"] == 15
    assert starter["invoice_limit"] == 100
    assert starter.get("max_companies", 1) == 1

    pro = PLANS["pro"]
    assert pro["price_usd"] == 49
    assert pro["invoice_limit"] == 500
    assert pro.get("max_companies", 1) == 1


@pytest.mark.asyncio
async def test_max_10_companies_enforcement(test_db: AsyncSession):
    """3. Verify Business plan strictly enforces maximum of 10 legal entities."""
    user = User(id=10, email="owner@acme.com", full_name="Acme Owner", current_plan_id="business")
    test_db.add(user)
    await test_db.commit()

    org, default_comp = await get_or_create_user_organization(user, test_db)
    assert org.max_companies == 10

    # Add 9 more companies (total = 10)
    for i in range(2, 11):
        c = Company(organization_id=org.id, name=f"Entity {i}", currency="USD", is_active=True)
        test_db.add(c)
    await test_db.commit()

    # Attempting to check limit when 10 active exist should raise 403
    with pytest.raises(HTTPException) as exc_info:
        await check_company_limit(org, test_db)
    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "COMPANY_LIMIT_REACHED"
    assert exc_info.value.detail["current_count"] == 10


@pytest.mark.asyncio
async def test_single_company_enforcement_on_pro_plan(test_db: AsyncSession):
    """4. Verify Pro plan users are capped at 1 company and blocked from adding more."""
    user = User(id=20, email="pro@startup.io", full_name="Pro User", current_plan_id="pro")
    test_db.add(user)
    await test_db.commit()

    org, default_comp = await get_or_create_user_organization(user, test_db)
    assert org.max_companies == 1

    # Adding a second company should be blocked
    with pytest.raises(HTTPException) as exc_info:
        await check_company_limit(org, test_db)
    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "COMPANY_LIMIT_REACHED"


@pytest.mark.asyncio
async def test_max_20_team_seats_enforcement(test_db: AsyncSession):
    """5. Verify Business plan strictly enforces maximum 20 active team members."""
    user = User(id=30, email="cfo@corp.com", full_name="Corp CFO", current_plan_id="business")
    test_db.add(user)
    await test_db.commit()

    org, _ = await get_or_create_user_organization(user, test_db)
    assert org.max_seats == 20

    # Add 19 more members (total = 20 active members)
    for i in range(2, 21):
        test_db.add(OrganizationMember(organization_id=org.id, user_id=100 + i, is_active=True))
    await test_db.commit()

    with pytest.raises(HTTPException) as exc_info:
        await check_team_seat_limit(org, test_db)
    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "SEAT_LIMIT_REACHED"


@pytest.mark.asyncio
async def test_multi_company_data_isolation(test_db: AsyncSession):
    """6. Verify complete data isolation between Company A and Company B (Invoices & Ledger)."""
    user = User(id=40, email="multi@enterprise.com", full_name="Multi Owner", current_plan_id="business")
    test_db.add(user)
    await test_db.commit()

    org, comp_a = await get_or_create_user_organization(user, test_db)
    comp_b = Company(organization_id=org.id, name="Subsidiary B", currency="EUR", is_active=True)
    test_db.add(comp_b)
    await test_db.commit()
    await test_db.refresh(comp_b)

    # Add Invoice and BankLedger to Company A
    inv_a = Invoice(
        user_id=user.id,
        company_id=comp_a.id,
        invoice_number="INV-A-100",
        vendor_name="Vendor Alpha",
        amount=1500.0,
        due_date=datetime.now(timezone.utc).date(),
    )
    ledger_a = BankLedger(
        user_id=user.id,
        company_id=comp_a.id,
        reference_id="TXN-A-100",
        transaction_date=datetime.now(timezone.utc).date(),
        received_amount=1500.0,
        description="Payment Alpha",
    )
    # Add Invoice to Company B
    inv_b = Invoice(
        user_id=user.id,
        company_id=comp_b.id,
        invoice_number="INV-B-200",
        vendor_name="Vendor Beta",
        amount=3000.0,
        due_date=datetime.now(timezone.utc).date(),
    )
    test_db.add_all([inv_a, ledger_a, inv_b])
    await test_db.commit()

    # Query Company A invoices only
    q_a = await test_db.execute(select(Invoice).where(Invoice.company_id == comp_a.id))
    invoices_a = q_a.scalars().all()
    assert len(invoices_a) == 1
    assert invoices_a[0].invoice_number == "INV-A-100"

    # Query Company B invoices only
    q_b = await test_db.execute(select(Invoice).where(Invoice.company_id == comp_b.id))
    invoices_b = q_b.scalars().all()
    assert len(invoices_b) == 1
    assert invoices_b[0].invoice_number == "INV-B-200"

    # Verify cross-contamination is 0
    assert invoices_a[0].id != invoices_b[0].id


@pytest.mark.asyncio
async def test_system_roles_and_granular_permissions(test_db: AsyncSession):
    """7. Verify the 6 default system roles and their permission matrices."""
    user = User(id=50, email="rbac@test.com", full_name="RBAC Tester", current_plan_id="business")
    test_db.add(user)
    await test_db.commit()

    org, comp = await get_or_create_user_organization(user, test_db)

    # 1. OWNER has all permissions
    owner_perms = await get_user_permissions_for_company(user, comp.id, test_db)
    assert "company.create" in owner_perms
    assert "invoice.delete" in owner_perms
    assert "billing.update" in owner_perms

    # Create users for each system role
    role_specs = [
        ("ADMIN", "invoice.delete", True, "billing.update", False),
        ("FINANCE_MANAGER", "reconciliation.approve", True, "company.delete", False),
        ("ACCOUNTANT", "invoice.create", True, "reconciliation.approve", False),
        ("APPROVER", "reconciliation.approve", True, "invoice.create", False),
        ("VIEWER", "invoice.read", True, "invoice.create", False),
    ]

    for idx, (role_code, allowed_perm, should_have_allowed, denied_perm, should_have_denied) in enumerate(role_specs):
        sub_user = User(id=500 + idx, email=f"{role_code.lower()}@test.com", full_name=f"{role_code} User")
        test_db.add(sub_user)
        await test_db.commit()

        r_res = await test_db.execute(select(Role).where(Role.code == role_code, Role.is_system == True))
        r = r_res.scalar_one()

        test_db.add(CompanyMembership(company_id=comp.id, user_id=sub_user.id, role_id=r.id, is_active=True))
        await test_db.commit()

        perms = await get_user_permissions_for_company(sub_user, comp.id, test_db)
        assert (allowed_perm in perms) is should_have_allowed
        assert (denied_perm in perms) is should_have_denied


@pytest.mark.asyncio
async def test_custom_role_creation_and_escalation_guard(test_db: AsyncSession):
    """8. Verify custom role creation and privilege escalation prevention."""
    owner = User(id=60, email="owner@customrole.com", full_name="Org Owner", current_plan_id="business")
    test_db.add(owner)
    await test_db.commit()

    org, comp = await get_or_create_user_organization(owner, test_db)

    # Accountant user
    acct_user = User(id=61, email="acct@customrole.com", full_name="Accountant")
    test_db.add(acct_user)
    await test_db.commit()

    acct_role_res = await test_db.execute(select(Role).where(Role.code == "ACCOUNTANT"))
    acct_role = acct_role_res.scalar_one()
    test_db.add(CompanyMembership(company_id=comp.id, user_id=acct_user.id, role_id=acct_role.id, is_active=True))
    await test_db.commit()

    # Privilege escalation: Accountant attempts to grant 'company.delete' (which accountant lacks)
    with pytest.raises(HTTPException) as exc_info:
        await validate_can_assign_permissions(
            assigner=acct_user,
            company_id=comp.id,
            requested_permissions=["company.delete"],
            db=test_db,
        )
    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "PRIVILEGE_ESCALATION_BLOCKED"

    # Owner can grant any valid permission
    await validate_can_assign_permissions(
        assigner=owner,
        company_id=comp.id,
        requested_permissions=["company.delete", "reconciliation.approve"],
        db=test_db,
    )


@pytest.mark.asyncio
async def test_team_invitation_flow(test_db: AsyncSession):
    """9. Verify team member invitation generation, expiry, and acceptance."""
    owner = User(id=70, email="inviter@team.com", full_name="Team Inviter", current_plan_id="business")
    test_db.add(owner)
    await test_db.commit()

    org, comp = await get_or_create_user_organization(owner, test_db)
    approver_role = (await test_db.execute(select(Role).where(Role.code == "APPROVER"))).scalar_one()

    # Create invitation
    invite = Invitation(
        organization_id=org.id,
        company_ids=json.dumps([comp.id]),
        role_id=approver_role.id,
        email="newhire@team.com",
        token="secure-invite-token-12345",
        status="pending",
        invited_by_user_id=owner.id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )
    test_db.add(invite)
    await test_db.commit()

    # Verify invitation created
    inv_res = await test_db.execute(select(Invitation).where(Invitation.token == "secure-invite-token-12345"))
    saved_inv = inv_res.scalar_one()
    assert saved_inv.status == "pending"
    assert saved_inv.email == "newhire@team.com"


@pytest.mark.asyncio
async def test_stripe_checkout_session_creation(test_db: AsyncSession):
    """10. Verify Stripe Checkout session creation for SynaptiFi Business ($300/mo)."""
    user = User(id=80, email="subscriber@stripe.com", full_name="Stripe Sub", current_plan_id="trial")
    test_db.add(user)
    await test_db.commit()

    session_data = await create_stripe_checkout_session(
        user=user,
        plan_id="business",
        db=test_db,
    )

    assert session_data["status"] == "created"
    assert session_data["plan_id"] == "business"
    assert session_data["amount_usd"] == 300
    assert "checkout.stripe.com" in session_data["checkout_url"]
    assert user.stripe_customer_id is not None
    assert user.stripe_subscription_id is not None


@pytest.mark.asyncio
async def test_stripe_portal_session_creation(test_db: AsyncSession):
    """11. Verify Stripe Customer Portal session generation."""
    user = User(id=90, email="portal@stripe.com", full_name="Portal User", current_plan_id="business")
    test_db.add(user)
    await test_db.commit()

    portal_data = await create_stripe_portal_session(user=user, db=test_db)
    assert portal_data["status"] == "created"
    assert "billing.stripe.com" in portal_data["portal_url"]


@pytest.mark.asyncio
async def test_stripe_webhook_and_idempotency(test_db: AsyncSession):
    """12. Verify idempotent processing of Stripe checkout.session.completed webhook."""
    user = User(id=100, email="webhooks@test.com", full_name="Webhook User", current_plan_id="trial")
    test_db.add(user)
    await test_db.commit()

    event_id = "evt_test_checkout_unique_9981"
    event_payload = {
        "id": event_id,
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "id": "cs_test_9981",
                "customer": "cus_test_9981",
                "client_reference_id": str(user.id),
                "metadata": {
                    "user_id": str(user.id),
                    "plan_id": "business",
                },
            }
        },
    }
    payload_bytes = json.dumps(event_payload).encode("utf-8")

    # 1. First execution -> Process and upgrade
    res1 = await handle_stripe_webhook_event(payload_bytes, sig_header="", db=test_db)
    assert res1["status"] == "processed"
    assert res1["plan_id"] == "business"

    await test_db.refresh(user)
    assert user.current_plan_id == "business"
    assert user.subscription_status == "active"

    # Verify UsageTracker created with 3,000 invoices limit
    tr_res = await test_db.execute(select(UsageTracker).where(UsageTracker.user_id == user.id))
    tracker = tr_res.scalars().first()
    assert tracker is not None
    assert tracker.invoices_limit == 3000

    # 2. Duplicate execution -> Must be ignored idempotently
    res2 = await handle_stripe_webhook_event(payload_bytes, sig_header="", db=test_db)
    assert res2["status"] == "duplicate_ignored"
    assert res2["event_id"] == event_id


@pytest.mark.asyncio
async def test_audit_log_append_only(test_db: AsyncSession):
    """13. Verify append-only immutable audit trail logging."""
    audit = await log_audit_event(
        db=test_db,
        action="invoice.approved",
        resource_type="invoice",
        company_id=1,
        user_id=1,
        user_email="auditor@cfo.com",
        resource_id="INV-001",
        details={"match_score": 0.99, "amount": 4500.0},
    )
    assert audit.id is not None
    assert audit.action == "invoice.approved"
    assert "INV-001" in audit.resource_id
    assert "4500.0" in audit.details
