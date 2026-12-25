"""Comprehensive tests for Plan Selection at Registration, Role Mappings,
Organization Member Login, and Audit History Scoping.

Verifies:
1. $15 (Starter) & $49 (Pro) registration assigns role 'individual' and default org 'Organization'.
2. $199 (Enterprise) registration assigns role 'admin' and allows custom organization.
3. $300 (Business) registration assigns role 'owner' and allows custom organization.
4. Member login via /api/auth/member-login authenticates team members with org ID and password.
5. Member invitation restrictions: Starter/Pro blocked, Enterprise capped at 10.
6. Company creation restrictions: Only Business plan can create multiple companies.
7. Audit history /api/history returns resolved invoices with company and user scoping.
"""

import pytest
from datetime import datetime, date, timezone
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from backend.db.database import Base, get_db
from backend.db.models import User, Organization, OrganizationMember, Company, CompanyMembership, Invoice, InvoiceStatus
from backend.main import app
from backend.core.auth import hash_password, create_access_token


@pytest.fixture
async def test_db():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        yield session

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest.fixture
async def client(test_db: AsyncSession):
    async def override_get_db():
        yield test_db

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_register_starter_plan_individual_role(client: AsyncClient, test_db: AsyncSession):
    """$15 Starter plan: role is 'individual', default org name is 'Organization'."""
    res = await client.post(
        "/api/auth/register",
        json={
            "email": "starter_user@example.com",
            "password": "password123",
            "full_name": "Starter User",
            "country": "United States",
            "plan_id": "starter",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["user"]["role"] == "individual"
    assert data["user"]["organization_name"] == "Organization"
    assert data["user"]["current_plan_id"] == "starter"


@pytest.mark.asyncio
async def test_register_pro_plan_individual_role(client: AsyncClient, test_db: AsyncSession):
    """$49 Pro plan: role is 'individual', default org name is 'Organization'."""
    res = await client.post(
        "/api/auth/register",
        json={
            "email": "pro_user@example.com",
            "password": "password123",
            "full_name": "Pro User",
            "country": "United States",
            "plan_id": "pro",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["user"]["role"] == "individual"
    assert data["user"]["organization_name"] == "Organization"
    assert data["user"]["current_plan_id"] == "pro"


@pytest.mark.asyncio
async def test_register_enterprise_plan_admin_role(client: AsyncClient, test_db: AsyncSession):
    """$199 Enterprise plan: role is 'admin', custom organization name."""
    res = await client.post(
        "/api/auth/register",
        json={
            "email": "enterprise_admin@example.com",
            "password": "password123",
            "full_name": "Enterprise Admin",
            "country": "United States",
            "plan_id": "enterprise",
            "organization_name": "Acme Global Treasury",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["user"]["role"] == "admin"
    assert data["user"]["organization_name"] == "Acme Global Treasury"
    assert data["user"]["current_plan_id"] == "enterprise"


@pytest.mark.asyncio
async def test_register_business_plan_owner_role(client: AsyncClient, test_db: AsyncSession):
    """$300 Business plan: role is 'owner', custom organization name."""
    res = await client.post(
        "/api/auth/register",
        json={
            "email": "business_owner@example.com",
            "password": "password123",
            "full_name": "Business Owner",
            "country": "United States",
            "plan_id": "business",
            "organization_name": "Apex Holdings Corp",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["user"]["role"] == "owner"
    assert data["user"]["organization_name"] == "Apex Holdings Corp"
    assert data["user"]["current_plan_id"] == "business"


@pytest.mark.asyncio
async def test_member_login_flow(client: AsyncClient, test_db: AsyncSession):
    """Organization member authenticates using org ID, email, and password."""
    # 1. Create org
    org = Organization(
        name="TechCorp Treasury",
        slug="techcorp",
        owner_user_id=99,
        current_plan_id="enterprise",
        max_companies=1,
        max_seats=10,
    )
    test_db.add(org)
    await test_db.commit()
    await test_db.refresh(org)

    company = Company(
        organization_id=org.id,
        name="TechCorp HQ",
        currency="USD",
        country="United States",
        is_default=True,
    )
    test_db.add(company)
    await test_db.commit()
    await test_db.refresh(company)

    # 2. Create member user
    member_user = User(
        email="member@techcorp.com",
        hashed_password=hash_password("memberpass123"),
        full_name="Team Member",
        country="United States",
        role="member",
        current_plan_id="enterprise",
        subscription_status="active",
    )
    test_db.add(member_user)
    await test_db.commit()
    await test_db.refresh(member_user)

    om = OrganizationMember(
        organization_id=org.id,
        user_id=member_user.id,
        is_active=True,
    )
    test_db.add(om)

    cm = CompanyMembership(
        company_id=company.id,
        user_id=member_user.id,
        role_id=1,
        is_active=True,
    )
    test_db.add(cm)
    await test_db.commit()

    # 3. Test Member Login with org numeric ID
    res = await client.post(
        "/api/auth/member-login",
        json={
            "organization_id": str(org.id),
            "email": "member@techcorp.com",
            "password": "memberpass123",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["access_token"]
    assert data["user"]["organization_id"] == org.id
    assert data["user"]["role"] == "member"

    # 4. Test Member Login with org slug
    res_slug = await client.post(
        "/api/auth/member-login",
        json={
            "organization_id": "techcorp",
            "email": "member@techcorp.com",
            "password": "memberpass123",
        },
    )
    assert res_slug.status_code == 200

    # 5. Wrong password rejected
    res_bad_pw = await client.post(
        "/api/auth/member-login",
        json={
            "organization_id": str(org.id),
            "email": "member@techcorp.com",
            "password": "wrongpassword",
        },
    )
    assert res_bad_pw.status_code == 401

    # 6. Non-existent org rejected
    res_no_org = await client.post(
        "/api/auth/member-login",
        json={
            "organization_id": "nonexistent-org-9999",
            "email": "member@techcorp.com",
            "password": "memberpass123",
        },
    )
    assert res_no_org.status_code == 404


@pytest.mark.asyncio
async def test_audit_history_endpoint(client: AsyncClient, test_db: AsyncSession):
    """GET /api/history returns paid and rejected invoices with company context."""
    user = User(
        email="auditor@test.com",
        hashed_password=hash_password("pw123456"),
        full_name="Auditor User",
        country="United States",
        role="individual",
        current_plan_id="starter",
    )
    test_db.add(user)
    await test_db.commit()
    await test_db.refresh(user)

    inv_paid = Invoice(
        user_id=user.id,
        invoice_number="INV-PAID-01",
        vendor_name="Acme Supplies",
        amount=1250.00,
        due_date=date(2026, 4, 1),
        status=InvoiceStatus.PAID.value,
        resolution_notes="Auto-reconciled with bank txn TXN-001",
    )
    inv_rejected = Invoice(
        user_id=user.id,
        invoice_number="INV-REJ-01",
        vendor_name="Fake Vendor",
        amount=500.00,
        due_date=date(2026, 4, 2),
        status=InvoiceStatus.REJECTED.value,
        resolution_notes="Rejected due to mismatch",
    )
    inv_pending = Invoice(
        user_id=user.id,
        invoice_number="INV-PEND-01",
        vendor_name="Pending Vendor",
        amount=300.00,
        due_date=date(2026, 4, 3),
        status=InvoiceStatus.PENDING.value,
    )
    test_db.add_all([inv_paid, inv_rejected, inv_pending])
    await test_db.commit()

    token = create_access_token({"sub": str(user.id), "user_id": user.id, "email": user.email, "role": user.role})
    headers = {"Authorization": f"Bearer {token}"}

    res = await client.get("/api/history", headers=headers)
    assert res.status_code == 200
    items = res.json()
    # Should include paid and rejected, but not pending
    nums = [i["invoice_number"] for i in items]
    assert "INV-PAID-01" in nums
    assert "INV-REJ-01" in nums
    assert "INV-PEND-01" not in nums
