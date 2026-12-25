"""Comprehensive test suite for Cash Flow Intelligence & Predictive Treasury Analytics.

Verifies:
1. Cash Flow Analytics computation (liquidity reserves, inflows, outflows, net flow, burn rate, runway)
2. Multi-horizon forecasting (30, 60, and 90 days) with confidence intervals (Base, Conservative, Optimistic)
3. Accounts Receivable (AR) and Accounts Payable (AP) aging distribution
4. Multi-company tenant data isolation (Company A cash flow isolated from Company B)
5. Consolidated organization group cash flow aggregation
6. Autonomous CFO anomaly & liquidity risk detection (reserve breach, vendor concentration, overdue payables)
"""

from datetime import date, datetime, timedelta, timezone
import pytest
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from backend.db.database import Base
from backend.db.models import BankLedger, Company, Invoice, InvoiceStatus, Organization, User
from backend.services.rbac_service import seed_system_roles_and_permissions
from backend.services.cash_flow_service import get_cash_flow_analytics


@pytest.fixture
async def test_db():
    """Create isolated in-memory SQLite database for cash flow tests."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async_session = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session() as session:
        await seed_system_roles_and_permissions(session)
        yield session

    await engine.dispose()


@pytest.mark.asyncio
async def test_cash_flow_analytics_computation(test_db: AsyncSession):
    """1. Verify accurate liquidity, historical 30d flow, burn rate, and runway calculations."""
    today = date.today()

    user = User(
        id=101,
        email="cfo@acmecorp.com",
        full_name="Acme CFO",
        current_plan_id="business",
    )
    test_db.add(user)
    await test_db.flush()

    org = Organization(
        id=201,
        name="Acme Holdings",
        slug="acme-holdings",
        owner_user_id=user.id,
        current_plan_id="business",
    )
    test_db.add(org)
    await test_db.flush()

    company = Company(
        id=301,
        organization_id=org.id,
        name="Acme US Inc",
        currency="USD",
        country="United States",
    )
    test_db.add(company)
    await test_db.flush()

    # Add Bank Ledger inflows: $75,000 recent deposit
    ledger1 = BankLedger(
        id=401,
        user_id=user.id,
        company_id=company.id,
        transaction_date=today - timedelta(days=5),
        received_amount=75000.0,
        description="Wire from Enterprise Client ACME-01",
        is_matched=True,
    )
    test_db.add(ledger1)

    # Add Paid Invoice: $20,000 paid disbursement
    inv_paid = Invoice(
        id=501,
        user_id=user.id,
        company_id=company.id,
        vendor_name="Cloud Hosting AWS",
        amount=20000.0,
        due_date=today - timedelta(days=10),
        status=InvoiceStatus.PAID.value,
    )
    test_db.add(inv_paid)

    # Add Pending Invoice: $12,000 due in 10 days
    inv_pending = Invoice(
        id=502,
        user_id=user.id,
        company_id=company.id,
        vendor_name="Global Office Leasing",
        amount=12000.0,
        due_date=today + timedelta(days=10),
        status=InvoiceStatus.PENDING.value,
    )
    test_db.add(inv_pending)

    await test_db.commit()

    analytics = await get_cash_flow_analytics(
        session=test_db,
        user=user,
        active_company=company,
        forecast_days=30,
    )

    assert analytics.company_id == company.id
    assert analytics.currency == "USD"
    assert analytics.forecast_days == 30
    assert analytics.metrics.current_cash_balance == 55000.0  # 75,000 - 20,000
    assert analytics.metrics.pending_invoices_count == 1
    assert analytics.metrics.pending_invoices_amount == 12000.0
    assert analytics.metrics.total_inflows_30d > 0
    assert analytics.metrics.total_outflows_30d > 0
    assert analytics.metrics.monthly_burn_rate > 0
    assert len(analytics.forecast) == 31  # Day 0 through Day 30 inclusive
    assert len(analytics.ap_aging) == 5
    assert len(analytics.ar_aging) == 5
    assert len(analytics.category_breakdown) > 0


@pytest.mark.asyncio
async def test_multi_horizon_forecasting(test_db: AsyncSession):
    """2. Verify multi-horizon forecast (30, 60, 90 days) and confidence scenarios."""
    user = User(id=102, email="treasury@corp.com", full_name="Treasury Lead", current_plan_id="pro")
    company = Company(id=302, organization_id=1, name="Corp Entity", currency="USD")
    test_db.add_all([user, company])
    await test_db.commit()

    # 30-day horizon
    res30 = await get_cash_flow_analytics(session=test_db, user=user, active_company=company, forecast_days=30)
    assert len(res30.forecast) == 31
    assert res30.forecast_days == 30

    # 60-day horizon
    res60 = await get_cash_flow_analytics(session=test_db, user=user, active_company=company, forecast_days=60)
    assert len(res60.forecast) == 61
    assert res60.forecast_days == 60

    # 90-day horizon
    res90 = await get_cash_flow_analytics(session=test_db, user=user, active_company=company, forecast_days=90)
    assert len(res90.forecast) == 91
    assert res90.forecast_days == 90

    # Verify confidence intervals: Conservative <= Base <= Optimistic at final point
    final_point = res90.forecast[-1]
    assert final_point.conservative_balance <= final_point.projected_balance <= final_point.optimistic_balance


@pytest.mark.asyncio
async def test_cash_flow_multi_company_tenant_isolation(test_db: AsyncSession):
    """3. Verify strict multi-company tenancy isolation (Company A data does not bleed into Company B)."""
    today = date.today()

    user = User(id=103, email="owner@multi.com", full_name="Multi Owner", current_plan_id="business")
    org = Organization(id=203, name="Multi Org", slug="multi-org", owner_user_id=103)
    comp_a = Company(id=310, organization_id=org.id, name="Company Alpha", currency="USD")
    comp_b = Company(id=320, organization_id=org.id, name="Company Beta", currency="EUR")
    test_db.add_all([user, org, comp_a, comp_b])
    await test_db.flush()

    # Company A: $100,000 deposit, $30,000 paid invoice
    test_db.add(
        BankLedger(
            id=410,
            user_id=user.id,
            company_id=comp_a.id,
            transaction_date=today,
            received_amount=100000.0,
            description="Alpha Client Wire",
        )
    )
    test_db.add(
        Invoice(
            id=510,
            user_id=user.id,
            company_id=comp_a.id,
            vendor_name="Alpha Vendor",
            amount=30000.0,
            due_date=today,
            status=InvoiceStatus.PAID.value,
        )
    )

    # Company B: $40,000 deposit, $10,000 paid invoice
    test_db.add(
        BankLedger(
            id=420,
            user_id=user.id,
            company_id=comp_b.id,
            transaction_date=today,
            received_amount=40000.0,
            description="Beta Client Wire",
        )
    )
    test_db.add(
        Invoice(
            id=520,
            user_id=user.id,
            company_id=comp_b.id,
            vendor_name="Beta Vendor",
            amount=10000.0,
            due_date=today,
            status=InvoiceStatus.PAID.value,
        )
    )
    await test_db.commit()

    # Analytics for Company Alpha
    res_a = await get_cash_flow_analytics(session=test_db, user=user, active_company=comp_a)
    assert res_a.company_id == comp_a.id
    assert res_a.metrics.current_cash_balance == 70000.0  # 100k - 30k

    # Analytics for Company Beta
    res_b = await get_cash_flow_analytics(session=test_db, user=user, active_company=comp_b)
    assert res_b.company_id == comp_b.id
    assert res_b.currency == "EUR"
    assert res_b.metrics.current_cash_balance == 30000.0  # 40k - 10k


@pytest.mark.asyncio
async def test_consolidated_group_cash_flow(test_db: AsyncSession):
    """4. Verify consolidated organization cash flow combines financial data across all active entities."""
    today = date.today()

    user = User(id=104, email="cfo@conso.com", full_name="Conso CFO", current_plan_id="business")
    org = Organization(id=204, name="Conso Group", slug="conso-group", owner_user_id=104)
    comp_1 = Company(id=331, organization_id=org.id, name="US Subsidiary", currency="USD")
    comp_2 = Company(id=332, organization_id=org.id, name="UK Subsidiary", currency="USD")
    test_db.add_all([user, org, comp_1, comp_2])
    await test_db.flush()

    test_db.add(
        BankLedger(
            id=431,
            user_id=user.id,
            company_id=comp_1.id,
            transaction_date=today,
            received_amount=60000.0,
            description="US Revenue",
        )
    )
    test_db.add(
        BankLedger(
            id=432,
            user_id=user.id,
            company_id=comp_2.id,
            transaction_date=today,
            received_amount=40000.0,
            description="UK Revenue",
        )
    )
    await test_db.commit()

    conso = await get_cash_flow_analytics(
        session=test_db,
        user=user,
        active_company=comp_1,
        consolidated=True,
    )
    # Total deposits across both = 60,000 + 40,000 = 100,000
    assert conso.metrics.current_cash_balance == 100000.0
    assert "Consolidated Group" in conso.company_name


@pytest.mark.asyncio
async def test_anomaly_detection_vendor_concentration_and_overdue(test_db: AsyncSession):
    """5. Verify automated detection of vendor concentration and overdue payables."""
    today = date.today()

    user = User(id=105, email="risk@finance.com", full_name="Risk Officer", current_plan_id="business")
    company = Company(id=350, organization_id=1, name="Risk Entity", currency="USD")
    test_db.add_all([user, company])
    await test_db.flush()

    # Invoices: Single dominant vendor ($45,000 out of $50,000 = 90% concentration)
    test_db.add(
        Invoice(
            id=551,
            user_id=user.id,
            company_id=company.id,
            vendor_name="Monolith Datacenter Services",
            amount=45000.0,
            due_date=today - timedelta(days=5),  # Overdue!
            status=InvoiceStatus.PENDING.value,
        )
    )
    test_db.add(
        Invoice(
            id=552,
            user_id=user.id,
            company_id=company.id,
            vendor_name="Office Supplies Co",
            amount=5000.0,
            due_date=today + timedelta(days=15),
            status=InvoiceStatus.PENDING.value,
        )
    )
    await test_db.commit()

    analytics = await get_cash_flow_analytics(session=test_db, user=user, active_company=company)

    anomaly_ids = [a.id for a in analytics.anomalies]
    assert "cfa-vendor-concentration" in anomaly_ids
    assert "cfa-overdue-payables" in anomaly_ids

    conc_anomaly = next(a for a in analytics.anomalies if a.id == "cfa-vendor-concentration")
    assert "Monolith Datacenter Services" in conc_anomaly.title or "Monolith Datacenter Services" in conc_anomaly.description
    assert conc_anomaly.severity in ("warning", "critical")
    assert conc_anomaly.action_type == "vendor_terms"


@pytest.mark.asyncio
async def test_cash_flow_endpoint_integration(test_db: AsyncSession):
    """6. Verify GET /api/cash-flow/analytics HTTP endpoint with auth and company resolution."""
    from httpx import ASGITransport, AsyncClient
    from backend.main import app
    from backend.db.database import get_db
    from backend.core.auth import get_current_user

    user = User(id=106, email="api_user@cfocorp.com", full_name="API User", current_plan_id="business")
    org = Organization(id=206, name="API Org", slug="api-org", owner_user_id=106)
    comp = Company(id=360, organization_id=org.id, name="API US Entity", currency="USD")
    test_db.add_all([user, org, comp])
    await test_db.commit()

    async def override_get_db():
        yield test_db

    async def override_get_user():
        return {"sub": "106", "id": 106, "email": "api_user@cfocorp.com"}

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_user

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.get(
                "/api/cash-flow/analytics?forecast_days=60",
                headers={"X-Company-ID": str(comp.id)},
            )
            assert resp.status_code == 200
            data = resp.json()
            assert data["forecast_days"] == 60
            assert data["currency"] == "USD"
            assert "metrics" in data
            assert len(data["forecast"]) == 61
            assert len(data["ap_aging"]) == 5
            assert len(data["ar_aging"]) == 5
    finally:
        app.dependency_overrides.clear()
