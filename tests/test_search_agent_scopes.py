"""Comprehensive regression test suite for SynaptiFi AI Search Agent scope isolation.

Covers:
- TXN-890 specific transaction scope & variance regression test
- Requirement 16 test cases A through O:
  A. Specific transaction -> exactly one linked invoice
  B. Specific invoice -> exactly its linked transaction(s)
  C. Specific transaction + unrelated same-vendor transaction
  D. Specific transaction + unrelated same-amount transaction
  E. Specific transaction + same-date transaction
  F. Specific invoice + another invoice from same vendor
  G. Broad vendor query -> multiple records still work
  H. Broad unpaid query -> aggregation still works
  I. Transaction with no linked invoice
  J. Invoice with no linked transaction
  K. Split-payment invoice with multiple explicitly linked transactions
  L. Partial payment
  M. Overpayment
  N. Related records must not alter primary totals
  O. Cross-company / tenant records must never appear
"""

from datetime import date
import json
import pytest
from sqlalchemy import select, text

from backend.db.database import engine, init_db, AsyncSessionLocal
from backend.db.models import Invoice, BankLedger, InvoiceStatus, User
from backend.ai.ai_search_agent import run_ai_search_agent


@pytest.fixture(autouse=True)
async def setup_database():
    """Reset database tables before each test and ensure test users exist."""
    await init_db()
    async with engine.begin() as conn:
        await conn.execute(text("TRUNCATE TABLE invoices, bank_ledger RESTART IDENTITY CASCADE;"))

    async with AsyncSessionLocal() as session:
        # Ensure test users 100 and 200 exist for tenancy isolation tests
        u100_res = await session.execute(select(User).where(User.id == 100))
        if not u100_res.scalar_one_or_none():
            session.add(User(id=100, email="tenant100@test.com", full_name="Tenant 100"))
        u200_res = await session.execute(select(User).where(User.id == 200))
        if not u200_res.scalar_one_or_none():
            session.add(User(id=200, email="tenant200@test.com", full_name="Tenant 200"))
        await session.commit()
    yield


@pytest.mark.asyncio
async def test_section_8_txn_890_specific_transaction_scope_and_variance():
    """Regression test for Section 8:
    User query: 'TXN-890 details'
    TXN-890: amount = 9787.15, description = 'WIRE: Slack Technologies INV-1125'
    Explicit linked invoice: Invoice #1016, vendor = Linode, amount = 9754.75, status = paid
    Unrelated transaction: TXN-1455
    Unrelated invoice: Invoice #1213, vendor = Deel HR
    Verify TXN-1455 and Invoice #1213 do NOT alter primary totals, counts, status, or verdict.
    """
    async with AsyncSessionLocal() as session:
        # 1. Primary target transaction TXN-890
        txn_890 = BankLedger(
            reference_id="TXN-890",
            received_amount=9787.15,
            description="WIRE: Slack Technologies INV-1125",
            transaction_date=date(2026, 9, 10),
            is_matched=True,
        )
        session.add(txn_890)
        await session.commit()
        await session.refresh(txn_890)

        # 2. Explicit linked invoice (Invoice #1016)
        inv_1016 = Invoice(
            invoice_number="INV-1016",
            vendor_name="Linode",
            amount=9754.75,
            due_date=date(2026, 9, 10),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn_890.id,
            reasoning="Exact reconciliation link.",
        )
        session.add(inv_1016)
        await session.commit()
        await session.refresh(inv_1016)

        # Set mutual link
        txn_890.matched_invoice_id = inv_1016.id
        await session.commit()

        # 3. Unrelated transaction TXN-1455
        txn_1455 = BankLedger(
            reference_id="TXN-1455",
            received_amount=2500.00,
            description="WIRE: Deel Payroll",
            transaction_date=date(2026, 9, 12),
            is_matched=True,
        )
        session.add(txn_1455)
        await session.commit()
        await session.refresh(txn_1455)

        # 4. Unrelated invoice (Invoice #1213)
        inv_1213 = Invoice(
            invoice_number="INV-1213",
            vendor_name="Deel HR",
            amount=2500.00,
            due_date=date(2026, 9, 12),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn_1455.id,
        )
        session.add(inv_1213)
        await session.commit()
        await session.refresh(inv_1213)
        txn_1455.matched_invoice_id = inv_1213.id
        await session.commit()

        # Run Search Agent
        query = "TXN-890 details"
        res = await run_ai_search_agent(session, query)

        # Assert Scope Classification
        assert res["scope_type"] == "specific_entity"

        # Assert Primary Counts and Identity
        assert len(res["matched_transactions"]) == 1
        assert res["matched_transactions"][0]["id"] == txn_890.id
        assert res["matched_transactions"][0]["received_amount"] == 9787.15

        assert len(res["invoices"]) == 1
        assert res["invoices"][0]["id"] == inv_1016.id
        assert res["invoices"][0]["amount"] == 9754.75

        # Assert Primary Summary (MUST NOT include TXN-1455 or Invoice #1213)
        summary = res["summary"]
        assert summary["total_invoices"] == 1
        assert summary["total_amount"] == 9754.75
        assert summary["total_transactions"] == 1
        assert summary["total_transaction_amount"] == 9787.15
        assert summary["all_approved"] is True

        # Assert Variance & Overpayment: $9,787.15 - $9,754.75 = +$32.40
        assert summary["variance_amount"] == 32.40
        assert summary["overpayment_amount"] == 32.40
        assert summary["underpayment_amount"] == 0.0

        # Assert Unrelated records are isolated
        primary_inv_ids = [i["id"] for i in res["primary_records"]["invoices"]]
        assert inv_1213.id not in primary_inv_ids
        primary_tx_ids = [t["id"] for t in res["primary_records"]["transactions"]]
        assert txn_1455.id not in primary_tx_ids


@pytest.mark.asyncio
async def test_requirement_a_specific_transaction_to_single_linked_invoice():
    """A. Specific transaction -> exactly one linked invoice."""
    async with AsyncSessionLocal() as session:
        txn = BankLedger(
            reference_id="TXN-100",
            received_amount=500.0,
            description="Payment for Cloudflare",
            transaction_date=date(2026, 9, 1),
            is_matched=True,
        )
        session.add(txn)
        await session.commit()
        await session.refresh(txn)

        inv = Invoice(
            invoice_number="INV-200",
            vendor_name="Cloudflare",
            amount=500.0,
            due_date=date(2026, 9, 1),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn.id,
        )
        session.add(inv)
        await session.commit()
        await session.refresh(inv)

        txn.matched_invoice_id = inv.id
        await session.commit()

        res = await run_ai_search_agent(session, f"transaction {txn.id}")
        assert res["scope_type"] == "specific_entity"
        assert len(res["invoices"]) == 1
        assert res["invoices"][0]["id"] == inv.id
        assert len(res["matched_transactions"]) == 1
        assert res["matched_transactions"][0]["id"] == txn.id
        assert res["summary"]["total_amount"] == 500.0
        assert res["summary"]["variance_amount"] == 0.0


@pytest.mark.asyncio
async def test_requirement_b_specific_invoice_to_linked_transaction():
    """B. Specific invoice -> exactly its linked transaction(s)."""
    async with AsyncSessionLocal() as session:
        txn = BankLedger(
            reference_id="TXN-400",
            received_amount=150.0,
            description="Stripe payout fee",
            transaction_date=date(2026, 9, 5),
            is_matched=True,
        )
        session.add(txn)
        await session.commit()
        await session.refresh(txn)

        inv = Invoice(
            invoice_number="INV-300",
            vendor_name="Stripe Billing",
            amount=150.0,
            due_date=date(2026, 9, 5),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn.id,
        )
        session.add(inv)
        await session.commit()
        await session.refresh(inv)

        txn.matched_invoice_id = inv.id
        await session.commit()

        res = await run_ai_search_agent(session, "invoice INV-300 status")
        assert res["scope_type"] == "specific_entity"
        assert len(res["invoices"]) == 1
        assert res["invoices"][0]["id"] == inv.id
        assert len(res["matched_transactions"]) == 1
        assert res["matched_transactions"][0]["id"] == txn.id


@pytest.mark.asyncio
async def test_requirement_c_specific_transaction_unrelated_same_vendor_transaction():
    """C. Specific transaction + unrelated same-vendor transaction."""
    async with AsyncSessionLocal() as session:
        # Target transaction
        txn1 = BankLedger(
            reference_id="TXN-501",
            received_amount=1200.0,
            description="AWS Cloud Services Sept",
            transaction_date=date(2026, 9, 1),
            is_matched=True,
        )
        session.add(txn1)
        await session.commit()
        await session.refresh(txn1)

        inv1 = Invoice(
            invoice_number="INV-601",
            vendor_name="Amazon Web Services",
            amount=1200.0,
            due_date=date(2026, 9, 1),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn1.id,
        )
        session.add(inv1)
        await session.commit()
        await session.refresh(inv1)
        txn1.matched_invoice_id = inv1.id
        await session.commit()

        # Another transaction from same vendor
        txn2 = BankLedger(
            reference_id="TXN-502",
            received_amount=800.0,
            description="AWS Cloud Services Oct",
            transaction_date=date(2026, 10, 1),
            is_matched=True,
        )
        session.add(txn2)
        await session.commit()
        await session.refresh(txn2)

        inv2 = Invoice(
            invoice_number="INV-602",
            vendor_name="Amazon Web Services",
            amount=800.0,
            due_date=date(2026, 10, 1),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn2.id,
        )
        session.add(inv2)
        await session.commit()
        await session.refresh(inv2)
        txn2.matched_invoice_id = inv2.id
        await session.commit()

        res = await run_ai_search_agent(session, "TXN-501 details")
        assert res["scope_type"] == "specific_entity"
        assert res["summary"]["total_transactions"] == 1
        assert res["summary"]["total_transaction_amount"] == 1200.0
        assert res["summary"]["total_invoices"] == 1
        assert res["summary"]["total_amount"] == 1200.0
        # TXN-502 must NOT be in primary
        assert [t["id"] for t in res["matched_transactions"]] == [txn1.id]
        # TXN-502 may be in related records
        related_ids = [t["id"] for t in res["related_records"]["transactions"]]
        assert txn2.id in related_ids


@pytest.mark.asyncio
async def test_requirement_d_specific_transaction_unrelated_same_amount_transaction():
    """D. Specific transaction + unrelated same-amount transaction."""
    async with AsyncSessionLocal() as session:
        txn1 = BankLedger(
            reference_id="TXN-701",
            received_amount=999.0,
            description="Target payment",
            transaction_date=date(2026, 9, 2),
            is_matched=True,
        )
        session.add(txn1)
        await session.commit()
        await session.refresh(txn1)

        inv1 = Invoice(
            invoice_number="INV-801",
            vendor_name="Vendor Alpha",
            amount=999.0,
            due_date=date(2026, 9, 2),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn1.id,
        )
        session.add(inv1)
        await session.commit()
        await session.refresh(inv1)
        txn1.matched_invoice_id = inv1.id
        await session.commit()

        # Unrelated transaction with exact same amount
        txn2 = BankLedger(
            reference_id="TXN-702",
            received_amount=999.0,
            description="Unrelated payment same amount",
            transaction_date=date(2026, 9, 3),
        )
        session.add(txn2)
        await session.commit()

        res = await run_ai_search_agent(session, f"transaction {txn1.id}")
        assert res["summary"]["total_transaction_amount"] == 999.0
        assert res["summary"]["total_transactions"] == 1
        assert [t["id"] for t in res["matched_transactions"]] == [txn1.id]


@pytest.mark.asyncio
async def test_requirement_e_specific_transaction_same_date_transaction():
    """E. Specific transaction + same-date transaction."""
    async with AsyncSessionLocal() as session:
        target_date = date(2026, 9, 15)
        txn1 = BankLedger(
            reference_id="TXN-901",
            received_amount=300.0,
            description="Txn 901 on Sept 15",
            transaction_date=target_date,
            is_matched=True,
        )
        session.add(txn1)
        await session.commit()
        await session.refresh(txn1)

        inv1 = Invoice(
            invoice_number="INV-1001",
            vendor_name="Vendor A",
            amount=300.0,
            due_date=target_date,
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn1.id,
        )
        session.add(inv1)
        await session.commit()
        await session.refresh(inv1)
        txn1.matched_invoice_id = inv1.id
        await session.commit()

        txn2 = BankLedger(
            reference_id="TXN-902",
            received_amount=700.0,
            description="Txn 902 also on Sept 15",
            transaction_date=target_date,
        )
        session.add(txn2)
        await session.commit()

        res = await run_ai_search_agent(session, "TXN-901")
        assert res["summary"]["total_transactions"] == 1
        assert res["summary"]["total_transaction_amount"] == 300.0


@pytest.mark.asyncio
async def test_requirement_f_specific_invoice_another_invoice_from_same_vendor():
    """F. Specific invoice + another invoice from same vendor."""
    async with AsyncSessionLocal() as session:
        inv1 = Invoice(
            invoice_number="INV-1101",
            vendor_name="Datadog",
            amount=450.0,
            due_date=date(2026, 9, 10),
            status=InvoiceStatus.PAID.value,
        )
        inv2 = Invoice(
            invoice_number="INV-1102",
            vendor_name="Datadog",
            amount=900.0,
            due_date=date(2026, 9, 20),
            status=InvoiceStatus.PENDING.value,
        )
        session.add_all([inv1, inv2])
        await session.commit()
        await session.refresh(inv1)
        await session.refresh(inv2)

        res = await run_ai_search_agent(session, "invoice INV-1101 status")
        assert res["scope_type"] == "specific_entity"
        assert res["summary"]["total_invoices"] == 1
        assert res["summary"]["total_amount"] == 450.0
        assert res["invoices"][0]["id"] == inv1.id
        # INV-1102 should be in related records, not primary
        related_ids = [i["id"] for i in res["related_records"]["invoices"]]
        assert inv2.id in related_ids


@pytest.mark.asyncio
async def test_requirement_g_broad_vendor_query_multi_records():
    """G. Broad vendor query -> multiple records still work."""
    async with AsyncSessionLocal() as session:
        inv1 = Invoice(
            vendor_name="Twilio",
            amount=200.0,
            due_date=date(2026, 9, 1),
            status=InvoiceStatus.PAID.value,
        )
        inv2 = Invoice(
            vendor_name="Twilio",
            amount=300.0,
            due_date=date(2026, 9, 15),
            status=InvoiceStatus.PENDING.value,
        )
        session.add_all([inv1, inv2])
        await session.commit()

        res = await run_ai_search_agent(session, "Twilio vendor ki pending invoices kitni hai?")
        assert res["scope_type"] == "broad_search"
        assert res["summary"]["total_invoices"] == 2
        assert res["summary"]["total_amount"] == 500.0
        assert res["summary"]["paid_amount"] == 200.0
        assert res["summary"]["pending_amount"] == 300.0


@pytest.mark.asyncio
async def test_requirement_h_broad_unpaid_query():
    """H. Broad unpaid query -> aggregation still works."""
    async with AsyncSessionLocal() as session:
        inv1 = Invoice(
            vendor_name="Vendor One",
            amount=500.0,
            due_date=date(2026, 9, 1),
            status=InvoiceStatus.PENDING.value,
        )
        inv2 = Invoice(
            vendor_name="Vendor Two",
            amount=750.0,
            due_date=date(2026, 9, 2),
            status=InvoiceStatus.PENDING.value,
        )
        inv3 = Invoice(
            vendor_name="Vendor Three",
            amount=1000.0,
            due_date=date(2026, 9, 3),
            status=InvoiceStatus.PAID.value,
        )
        session.add_all([inv1, inv2, inv3])
        await session.commit()

        res = await run_ai_search_agent(session, "pending invoices check")
        assert res["summary"]["pending_count"] == 2
        assert res["summary"]["pending_amount"] == 1250.0


@pytest.mark.asyncio
async def test_requirement_i_transaction_with_no_linked_invoice():
    """I. Transaction with no linked invoice."""
    async with AsyncSessionLocal() as session:
        txn = BankLedger(
            reference_id="TXN-1200",
            received_amount=420.0,
            description="Unallocated customer deposit",
            transaction_date=date(2026, 9, 8),
            is_matched=False,
        )
        session.add(txn)
        await session.commit()

        res = await run_ai_search_agent(session, "TXN-1200 details")
        assert res["scope_type"] == "specific_entity"
        assert len(res["matched_transactions"]) == 1
        assert len(res["invoices"]) == 0
        assert res["summary"]["has_matching_invoice"] is False
        assert res["summary"]["total_invoices"] == 0
        assert res["summary"]["total_transaction_amount"] == 420.0


@pytest.mark.asyncio
async def test_requirement_j_invoice_with_no_linked_transaction():
    """J. Invoice with no linked transaction."""
    async with AsyncSessionLocal() as session:
        inv = Invoice(
            invoice_number="INV-1300",
            vendor_name="Figma",
            amount=600.0,
            due_date=date(2026, 9, 12),
            status=InvoiceStatus.PENDING.value,
            matched_ledger_id=None,
        )
        session.add(inv)
        await session.commit()

        res = await run_ai_search_agent(session, "invoice INV-1300 status")
        assert res["scope_type"] == "specific_entity"
        assert len(res["invoices"]) == 1
        assert len(res["matched_transactions"]) == 0
        assert res["summary"]["has_matching_transaction"] is False
        assert res["summary"]["total_amount"] == 600.0


@pytest.mark.asyncio
async def test_requirement_k_split_payment_invoice_multiple_transactions():
    """K. Split-payment invoice with multiple explicitly linked transactions."""
    async with AsyncSessionLocal() as session:
        txn1 = BankLedger(
            reference_id="TXN-1401",
            received_amount=600.0,
            description="Split payment installment 1",
            transaction_date=date(2026, 9, 1),
            is_matched=True,
        )
        txn2 = BankLedger(
            reference_id="TXN-1402",
            received_amount=400.0,
            description="Split payment installment 2",
            transaction_date=date(2026, 9, 15),
            is_matched=True,
        )
        session.add_all([txn1, txn2])
        await session.commit()
        await session.refresh(txn1)
        await session.refresh(txn2)

        inv = Invoice(
            invoice_number="INV-1500",
            vendor_name="Oracle",
            amount=1000.0,
            due_date=date(2026, 9, 15),
            status=InvoiceStatus.PAID.value,
            matched_ledger_ids=json.dumps([txn1.id, txn2.id]),
        )
        session.add(inv)
        await session.commit()
        await session.refresh(inv)

        res = await run_ai_search_agent(session, "invoice INV-1500 details")
        assert res["scope_type"] == "specific_entity"
        assert len(res["invoices"]) == 1
        assert len(res["matched_transactions"]) == 2
        assert res["summary"]["total_amount"] == 1000.0
        assert res["summary"]["total_transaction_amount"] == 1000.0
        assert res["summary"]["variance_amount"] == 0.0


@pytest.mark.asyncio
async def test_requirement_l_partial_payment():
    """L. Partial payment: Transaction $600 towards Invoice $1000 (Underpayment $400)."""
    async with AsyncSessionLocal() as session:
        txn = BankLedger(
            reference_id="TXN-1601",
            received_amount=600.0,
            description="Partial payment for Zoom",
            transaction_date=date(2026, 9, 4),
            is_matched=True,
        )
        session.add(txn)
        await session.commit()
        await session.refresh(txn)

        inv = Invoice(
            invoice_number="INV-1701",
            vendor_name="Zoom Video",
            amount=1000.0,
            due_date=date(2026, 9, 4),
            status=InvoiceStatus.PENDING.value,
            matched_ledger_id=txn.id,
        )
        session.add(inv)
        await session.commit()
        await session.refresh(inv)
        txn.matched_invoice_id = inv.id
        await session.commit()

        res = await run_ai_search_agent(session, "TXN-1601 details")
        assert res["summary"]["variance_amount"] == -400.0
        assert res["summary"]["underpayment_amount"] == 400.0
        assert res["summary"]["overpayment_amount"] == 0.0


@pytest.mark.asyncio
async def test_requirement_m_overpayment():
    """M. Overpayment: Transaction $550 towards Invoice $500 (Overpayment $50)."""
    async with AsyncSessionLocal() as session:
        txn = BankLedger(
            reference_id="TXN-1801",
            received_amount=550.0,
            description="Overpayment for GitHub",
            transaction_date=date(2026, 9, 6),
            is_matched=True,
        )
        session.add(txn)
        await session.commit()
        await session.refresh(txn)

        inv = Invoice(
            invoice_number="INV-1901",
            vendor_name="GitHub Inc",
            amount=500.0,
            due_date=date(2026, 9, 6),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn.id,
        )
        session.add(inv)
        await session.commit()
        await session.refresh(inv)
        txn.matched_invoice_id = inv.id
        await session.commit()

        res = await run_ai_search_agent(session, "TXN-1801 payment kitni hai?")
        assert res["summary"]["variance_amount"] == 50.0
        assert res["summary"]["overpayment_amount"] == 50.0
        assert res["summary"]["underpayment_amount"] == 0.0


@pytest.mark.asyncio
async def test_requirement_n_related_records_do_not_alter_primary_totals():
    """N. Related records must not alter primary totals."""
    async with AsyncSessionLocal() as session:
        # Target transaction and invoice
        txn_target = BankLedger(
            reference_id="TXN-2001",
            received_amount=100.0,
            description="Payment for Service A",
            transaction_date=date(2026, 9, 1),
            is_matched=True,
        )
        session.add(txn_target)
        await session.commit()
        await session.refresh(txn_target)

        inv_target = Invoice(
            invoice_number="INV-2101",
            vendor_name="Service A",
            amount=100.0,
            due_date=date(2026, 9, 1),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=txn_target.id,
        )
        session.add(inv_target)
        await session.commit()
        await session.refresh(inv_target)
        txn_target.matched_invoice_id = inv_target.id
        await session.commit()

        # Contextual related records for Service A
        inv_rel = Invoice(
            invoice_number="INV-2102",
            vendor_name="Service A",
            amount=5000.0,
            due_date=date(2026, 9, 20),
            status=InvoiceStatus.PENDING.value,
        )
        txn_rel = BankLedger(
            reference_id="TXN-2002",
            received_amount=5000.0,
            description="Service A other payment",
            transaction_date=date(2026, 9, 20),
        )
        session.add_all([inv_rel, txn_rel])
        await session.commit()
        await session.refresh(inv_rel)
        await session.refresh(txn_rel)

        res = await run_ai_search_agent(session, "TXN-2001 details")
        # Primary summary MUST reflect only $100, never $5,100!
        assert res["summary"]["total_amount"] == 100.0
        assert res["summary"]["total_invoices"] == 1
        assert res["summary"]["total_transaction_amount"] == 100.0
        assert res["summary"]["total_transactions"] == 1
        # Related records should contain the $5,000 item
        assert len(res["related_records"]["invoices"]) >= 1
        assert res["related_records"]["invoices"][0]["id"] == inv_rel.id


@pytest.mark.asyncio
async def test_requirement_o_cross_company_records_never_appear():
    """O. Cross-company / tenant records must never appear."""
    async with AsyncSessionLocal() as session:
        # Tenant 100 data
        txn_t1 = BankLedger(
            reference_id="TXN-3001",
            received_amount=500.0,
            description="Tenant 100 Secret Transaction",
            transaction_date=date(2026, 9, 1),
            user_id=100,
        )
        session.add(txn_t1)
        await session.commit()
        await session.refresh(txn_t1)

        inv_t1 = Invoice(
            invoice_number="INV-4001",
            vendor_name="Tenant 100 Secret Vendor",
            amount=500.0,
            due_date=date(2026, 9, 1),
            status=InvoiceStatus.PAID.value,
            user_id=100,
            matched_ledger_id=txn_t1.id,
        )
        session.add(inv_t1)
        await session.commit()
        await session.refresh(inv_t1)
        txn_t1.matched_invoice_id = inv_t1.id
        await session.commit()

        # Tenant 200 data
        txn_t2 = BankLedger(
            reference_id="TXN-3002",
            received_amount=999.0,
            description="Tenant 200 Secret Transaction",
            transaction_date=date(2026, 9, 1),
            user_id=200,
        )
        session.add(txn_t2)
        await session.commit()
        await session.refresh(txn_t2)

        # Query as Tenant 200 searching for Tenant 100's transaction
        res_t2 = await run_ai_search_agent(session, "TXN-3001 details", user_id=200)
        assert len(res_t2["matched_transactions"]) == 0
        assert len(res_t2["invoices"]) == 0
        assert len(res_t2["related_records"]["transactions"]) == 0
        assert len(res_t2["related_records"]["invoices"]) == 0

        # Query as Tenant 100
        res_t1 = await run_ai_search_agent(session, "TXN-3001 details", user_id=100)
        assert len(res_t1["matched_transactions"]) == 1
        assert res_t1["matched_transactions"][0]["id"] == txn_t1.id
        # Tenant 200's record must not appear in Tenant 100's response
        all_t1_tx_ids = [t["id"] for t in res_t1["matched_transactions"]] + [t["id"] for t in res_t1["related_records"]["transactions"]]
        assert txn_t2.id not in all_t1_tx_ids
