"""Unit and integration tests for the 5-Layer Shortfall Protocol, Anti-Duplicate Protection,

Reconciliation Auditor, and User Special Instructions.
"""

import pytest
from datetime import date
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from backend.db.database import Base
from backend.db.models import BankLedger, Invoice, InvoiceStatus, User
from backend.reconciliation.shortfall_evaluator import (
    evaluate_shortfall_5_layers,
    parse_special_instruction_overrides,
)
from backend.reconciliation.reconciliation_auditor import (
    audit_user_reconciliation,
    resolve_duplicate_matches_for_user,
)


@pytest.mark.asyncio
async def test_special_instructions_parsing():
    """Verify natural language special instructions are accurately parsed."""
    prompt = "Please allow up to 2.5% fee on Stripe and accept $150 fee on HubSpot wire transfers."
    stripe_pct, stripe_max = parse_special_instruction_overrides("Stripe", prompt)
    assert stripe_pct == 2.5

    hubspot_pct, hubspot_max = parse_special_instruction_overrides("HubSpot", prompt)
    assert hubspot_max == 150.0

    prompt2 = "Accept up to 3% fee cut for Slack transactions"
    slack_pct, _ = parse_special_instruction_overrides("Slack Technologies", prompt2)
    assert slack_pct == 3.0


@pytest.mark.asyncio
async def test_5_layer_shortfall_protocol():
    """Verify shortfall evaluation against the 5-layer decision tree."""
    # Setup in-memory sqlite session
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async_session = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session() as session:
        # Create test user
        user = User(
            id=1,
            email="cfo@example.com",
            full_name="CFO User",
            hashed_password="hash",
            country="US",
        )
        session.add(user)
        await session.commit()

        # Case 1: Exact match -> 0 shortfall -> Acceptable
        inv1 = Invoice(
            id=101,
            invoice_number="INV-101",
            vendor_name="AWS Cloud",
            amount=5000.0,
            due_date=date(2026, 3, 1),
            status=InvoiceStatus.PENDING.value,
            user_id=1,
        )
        led1 = BankLedger(
            id=201,
            reference_id="REF-201",
            received_amount=5000.0,
            transaction_date=date(2026, 3, 2),
            description="AWS Cloud payment",
            user_id=1,
        )
        res1 = await evaluate_shortfall_5_layers(session, inv1, led1, user_id=1)
        assert res1.is_acceptable_fee is True
        assert res1.shortfall_amount == 0.0

        # Case 2: Layer 1 failure (> 5% default, e.g. 10% shortfall) -> EXCEPTION
        inv2 = Invoice(
            id=102,
            invoice_number="INV-102",
            vendor_name="Datadog",
            amount=1000.0,
            due_date=date(2026, 3, 1),
            status=InvoiceStatus.PENDING.value,
            user_id=1,
        )
        led2 = BankLedger(
            id=202,
            reference_id="REF-202",
            received_amount=900.0,  # 10% shortfall ($100 on $1000)
            transaction_date=date(2026, 3, 2),
            description="Datadog payment",
            user_id=1,
        )
        res2 = await evaluate_shortfall_5_layers(session, inv2, led2, user_id=1)
        assert res2.is_acceptable_fee is False
        assert res2.layer_failed == 1
        assert "exceeding" in res2.reasoning

        # Case 3: Layer 4 round fee pass ($25 fee on $2,500 = 1%, <= $100) -> Acceptable fee
        inv3 = Invoice(
            id=103,
            invoice_number="INV-103",
            vendor_name="Figma Inc",
            amount=2500.0,
            due_date=date(2026, 3, 1),
            status=InvoiceStatus.PENDING.value,
            user_id=1,
        )
        led3 = BankLedger(
            id=203,
            reference_id="REF-203",
            received_amount=2475.0,  # $25 fee
            transaction_date=date(2026, 3, 2),
            description="Figma Wire Transfer fee applied",
            user_id=1,
        )
        res3 = await evaluate_shortfall_5_layers(session, inv3, led3, user_id=1)
        assert res3.is_acceptable_fee is True
        assert res3.layer_passed == 4
        assert res3.decision == "paid_with_fee"

    await engine.dispose()


@pytest.mark.asyncio
async def test_reconciliation_auditor_detects_and_resolves_duplicate_match():
    """Verify duplicate matches are detected and resolved accurately."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async_session = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with async_session() as session:
        # Create test user
        user = User(
            id=1,
            email="test_auditor@example.com",
            full_name="Auditor User",
            hashed_password="hash",
            country="US",
        )
        session.add(user)
        await session.commit()

        # Create 1 bank ledger of $7,100
        ledger47 = BankLedger(
            id=47,
            reference_id="TXN-47",
            received_amount=7100.0,
            transaction_date=date(2026, 3, 1),
            description="Datadog Payment INV-2026-0045",
            is_matched=True,
            user_id=1,
        )
        session.add(ledger47)
        await session.flush()

        # Create 2 invoices both pointing to ledger 47 (the exact bug reported by user!)
        inv446 = Invoice(
            id=446,
            invoice_number="INV-2026-0045",
            vendor_name="Datadog Inc",
            amount=7100.0,
            due_date=date(2026, 3, 1),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=47,
            user_id=1,
        )
        inv496 = Invoice(
            id=496,
            invoice_number="INV-2026-0099",
            vendor_name="Datadog Inc",
            amount=7100.0,
            due_date=date(2026, 3, 2),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=47,  # Duplicate!
            user_id=1,
        )
        session.add_all([inv446, inv496])
        await session.commit()

        # Step 1: Run audit -> Should detect duplicate match!
        audit_report = await audit_user_reconciliation(session, user_id=1)
        assert audit_report["is_clean"] is False
        assert audit_report["status"] == "duplicate_detected"
        assert audit_report["duplicate_count"] == 1
        assert audit_report["total_paid_invoices_amount"] == 14200.0
        assert audit_report["total_matched_transactions_amount"] == 7100.0
        assert audit_report["paid_vs_matched_difference"] == 7100.0
        assert len(audit_report["duplicate_matches"]) == 1
        assert audit_report["duplicate_matches"][0]["ledger_id"] == 47

        # Step 2: Auto-resolve duplicate matches
        resolve_res = await resolve_duplicate_matches_for_user(session, user_id=1)
        assert resolve_res["status"] == "resolved"
        assert resolve_res["resolved_count"] == 1
        assert resolve_res["details"][0]["primary_invoice_id"] == 446  # Kept because INV-2026-0045 matched memo!

        # Step 3: Verify post-resolution state
        await session.refresh(inv446)
        await session.refresh(inv496)
        await session.refresh(ledger47)

        assert inv446.status == InvoiceStatus.PAID.value
        assert inv446.matched_ledger_id == 47
        assert ledger47.is_matched is True
        assert ledger47.matched_invoice_id == 446

        # Invoice 496 must now be flagged as an exception with matched_ledger_id=None
        assert inv496.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
        assert inv496.matched_ledger_id is None
        assert "Duplicate Match Exception" in inv496.reasoning

        # Verify audit is now clean of duplicate matches
        updated_audit = resolve_res["updated_audit"]
        assert updated_audit["duplicate_count"] == 0
        assert updated_audit["total_paid_invoices_amount"] == 7100.0
        assert updated_audit["total_matched_transactions_amount"] == 7100.0
        assert updated_audit["paid_vs_matched_difference"] == 0.0
        assert updated_audit["is_clean"] is True

    await engine.dispose()
