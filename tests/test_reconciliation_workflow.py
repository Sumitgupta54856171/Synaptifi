"""Exercise the compiled graph with a fresh database, without remote requests."""
from datetime import date, timedelta, datetime, timezone

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.db.database import Base
from backend.db.models import BankLedger, Invoice
from backend.db.reconciliation import PaymentAllocation, CorporateRelationship
from backend.reconciliation import agent
from backend.reconciliation.reconciliation_auditor import audit_user_reconciliation
from backend.reconciliation.relationships import cache

TODAY = date.today()


@pytest.fixture
async def db(monkeypatch, approve_reconciliation):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(agent, "AsyncSessionLocal", factory)
    async with factory() as session:
        yield session
    await engine.dispose()


def invoice(amount, vendor="Acme", uid=4, **kwargs):
    return Invoice(user_id=uid, amount=amount, vendor_name=vendor, due_date=TODAY, **kwargs)


def payment(amount, label="Acme", uid=4, days=0, **kwargs):
    return BankLedger(user_id=uid, received_amount=amount, description=label,
                      transaction_date=TODAY + timedelta(days=days), **kwargs)


async def run(db, *rows, uid=4, **options):
    db.add_all(rows)
    await db.commit()
    result = await agent.run_autonomous_agent(uid, **options)
    db.expire_all()
    return result


async def test_split_beats_fee_and_does_not_repeat(db):
    result = await run(db, invoice(1000), payment(975), payment(25))
    assert result["paid"] == 1 and result["unallocated_count"] == 0
    assert (await run(db))["processed"] == 0
    assert sorted(await db.scalars(select(PaymentAllocation.amount_cents))) == [2500, 97500]


@pytest.mark.parametrize("options,paid", [
    ({}, 1), ({"combination_limit": 1}, 0), ({"expected_fee_pct": 0}, 0),
    ({"max_fee_amount": 0}, 0), ({"special_instructions": "Strict 0% fee tolerance"}, 0),
])
async def test_split_policy(db, options, paid):
    result = await run(db, invoice(1000), payment(600), payment(390), **options)
    assert result["paid"] == paid


async def test_old_balance_has_priority_and_history(db):
    first = await run(db, invoice(1000), payment(600))
    assert first["partial_count"] == 1 and first["exceptions"] == 0
    second = await run(db, invoice(400), payment(200), payment(200))
    assert second["paid"] == 1 and second["exceptions"] == 1
    assert (await db.get(Invoice, 1)).status == "paid"
    assert (await db.get(Invoice, 2)).status == "exception_human_review"
    assert len(list(await db.scalars(select(PaymentAllocation)))) == 3


@pytest.mark.parametrize("memo,paid", [("Acme bank fee", 1), ("Acme", 0)])
async def test_cumulative_fee_requires_evidence(db, memo, paid):
    await run(db, invoice(1000), payment(600))
    result = await run(db, payment(390, memo))
    assert result["paid"] == paid
    assert result["partial_count"] == 1 - paid


async def test_cached_mixed_parent_split_and_expiry(db, monkeypatch):
    requests = []

    async def verify(vendors, merchants):
        requests.append(vendors)
        return {("github", "microsoft"): "https://www.wikidata.org/wiki/Q1#P749"}

    monkeypatch.setattr(cache, "discover", verify)
    result = await run(db, invoice(1000, "GitHub"), payment(400, "GitHub"), payment(600, "Microsoft"))
    assert result["details"][0]["phase"] == "corporate"
    again = await run(db, invoice(300, "GitHub", 5), payment(300, "Microsoft", 5), uid=5)
    assert again["details"][0]["phase"] == "direct"
    assert len(requests) == 1
    row = await db.scalar(select(CorporateRelationship))
    assert row.expires_at - row.verified_at == timedelta(hours=96)
    assert await cache.cached(db, {"github"}, datetime.now(timezone.utc) + timedelta(days=4)) == {}
    assert await db.scalar(select(CorporateRelationship)) is None


@pytest.mark.parametrize("enabled,paid", [(False, 0), (True, 3)])
async def test_many_invoices_are_opt_in_and_balance(db, enabled, paid):
    result = await run(db, invoice(400), invoice(350), invoice(250), payment(1000),
                       allow_many_to_one=enabled)
    assert result["paid"] == paid
    assert (await audit_user_reconciliation(db, 4))["duplicate_count"] == 0
    amounts = list(await db.scalars(select(PaymentAllocation.amount_cents)))
    assert sum(amounts) == (100000 if enabled else 0)


async def test_ambiguous_groups_remain_unallocated(db):
    result = await run(db, invoice(400), invoice(600), invoice(500), invoice(500), payment(1000),
                       allow_many_to_one=True)
    assert result["paid"] == 0 and result["unallocated_count"] == 1


async def test_value_evidence_and_ambiguity(db):
    result = await run(db, invoice(10), invoice(20), invoice(30), invoice(30),
                       payment(10, "Unknown"), payment(20, "Unknown", days=-30), payment(30, "Unknown"))
    assert result["paid"] == 1 and result["exceptions"] == 3
    assert result["details"][0]["phase"] == "value"


async def test_scope_and_scheduled_guard(db):
    result = await run(db, invoice(200, company_id=2), invoice(300, company_id=3),
                       invoice(500, company_id=2, ai_reconciliation_scheduled=True,
                               reconciliation_date=TODAY + timedelta(days=3)),
                       payment(200, company_id=3), payment(200, uid=7, company_id=2),
                       payment(500, company_id=2), company_id=2)
    assert result["processed"] == 1 and result["paid"] == 0
    assert result["scheduled_count"] == 1 and result["unallocated_count"] == 1


async def test_audit_includes_partial_and_fee_once(db):
    await run(db, invoice(1000), payment(600), payment(390), invoice(500, "Other"), payment(100, "Other"))
    report = await audit_user_reconciliation(db, 4)
    assert report["total_partial_received"] == 100
    assert report["total_approved_fees"] == 10
    assert report["paid_vs_matched_difference"] == 0


async def test_complete_legacy_partial_with_real_history(db):
    inv = invoice(700, status="exception_human_review")
    db.add(inv)
    await db.flush()
    prior = payment(400, is_matched=True, matched_invoice_id=inv.id)
    db.add(prior)
    await db.flush()
    inv.matched_ledger_id = prior.id
    assert (await run(db, payment(300)))["paid"] == 1
