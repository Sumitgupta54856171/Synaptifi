"""Integration tests for Multi-Transaction to Single Invoice Reconciliation."""

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from main import app
from database import engine, init_db


@pytest.fixture(autouse=True)
async def setup_database():
    """Reset database tables before each test."""
    await init_db()
    async with engine.begin() as conn:
        await conn.execute(text("TRUNCATE TABLE invoices, bank_ledger RESTART IDENTITY CASCADE;"))
        await conn.execute(text("INSERT INTO users (id, email, full_name, country, auth_provider, role) VALUES (1, 'test@autocfo.com', 'Test User', 'US', 'local', 'cfo_admin') ON CONFLICT (id) DO NOTHING;"))
    yield


@pytest.mark.asyncio
async def test_multi_transaction_split_reconciliation():
    """Test the scenario:
    1 vendor with $1,000.00 invoice.
    Paid via 3 split transactions: $500, $300, $200.
    1. 1-to-1 AI reconciliation leaves it as exception_human_review.
    2. Multi-match agent scans and discovers the 3-part split combination summing to $1,000.
    3. Applying multi-match reconciles the invoice to PAID and marks all 3 bank records matched.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Create $1,000 invoice for Acme Cloud
        inv_res = await client.post(
            "/api/invoices/",
            json={"vendor_name": "Acme Cloud Services", "amount": 1000.00, "due_date": "2026-09-30"},
        )
        assert inv_res.status_code == 201
        invoice_id = inv_res.json()["id"]

        # 2. Create 3 split bank ledger entries totaling $1,000 ($500 + $300 + $200)
        t1_res = await client.post(
            "/api/ledger/",
            json={"transaction_date": "2026-09-10", "received_amount": 500.00, "description": "ACH Wire Acme Cloud Tranche 1"},
        )
        t2_res = await client.post(
            "/api/ledger/",
            json={"transaction_date": "2026-09-15", "received_amount": 300.00, "description": "ACH Wire Acme Cloud Tranche 2"},
        )
        t3_res = await client.post(
            "/api/ledger/",
            json={"transaction_date": "2026-09-20", "received_amount": 200.00, "description": "ACH Wire Acme Cloud Final Settle"},
        )
        assert t1_res.status_code == 201
        assert t2_res.status_code == 201
        assert t3_res.status_code == 201

        # Also add an unrelated transaction for another vendor
        await client.post(
            "/api/ledger/",
            json={"transaction_date": "2026-09-12", "received_amount": 150.00, "description": "Office Supplies Inc"},
        )

        # 3. Mark invoice as exception_human_review (as occurs when 1-to-1 matching flags partial / unmatched)
        async with engine.begin() as conn:
            await conn.execute(text(f"UPDATE invoices SET status = 'exception_human_review' WHERE id = {invoice_id};"))

        check_inv = (await client.get(f"/api/invoices/{invoice_id}")).json()
        assert check_inv["status"] == "exception_human_review"

        # 4. Run Multi-Transaction Match Agent Scan
        scan_res = await client.post("/api/reconciliation/multi-match/scan")
        assert scan_res.status_code == 200
        scan_data = scan_res.json()

        assert scan_data["matches_found"] == 1
        candidate = scan_data["candidates"][0]
        assert candidate["invoice_id"] == invoice_id
        assert candidate["vendor_name"] == "Acme Cloud Services"
        assert candidate["invoice_amount"] == 1000.00
        assert candidate["combined_amount"] == 1000.00
        assert candidate["difference"] == 0.0
        assert candidate["confidence_score"] >= 0.95
        assert len(candidate["transactions"]) == 3

        ledger_ids = [t["id"] for t in candidate["transactions"]]
        assert len(ledger_ids) == 3

        # 5. Apply the multi-transaction match (Combine & Reconcile)
        apply_res = await client.post(
            "/api/reconciliation/multi-match/apply",
            json={
                "invoice_id": invoice_id,
                "ledger_ids": ledger_ids,
                "notes": "Verified 3-part tranche payment via vendor remittance",
            },
        )
        assert apply_res.status_code == 200
        apply_data = apply_res.json()
        assert apply_data["status"] == "success"
        assert apply_data["reconciled_amount"] == 1000.00

        # 6. Verify Database State
        final_inv = (await client.get(f"/api/invoices/{invoice_id}")).json()
        assert final_inv["status"] == "paid"
        assert "Multi-Transaction Reconciliation" in final_inv["resolution_notes"]
        assert "3 split bank deposits" in final_inv["resolution_notes"]

        # Verify all 3 bank transactions are marked as matched
        ledger_all = (await client.get("/api/ledger/")).json()
        matched_txs = [l for l in ledger_all if l["id"] in ledger_ids]
        assert len(matched_txs) == 3
        for tx in matched_txs:
            assert tx["is_matched"] is True
            assert tx["matched_invoice_id"] == invoice_id

        # 7. Rescan should find 0 candidates now that they are reconciled
        rescan_res = await client.post("/api/reconciliation/multi-match/scan")
        assert rescan_res.status_code == 200
        assert rescan_res.json()["matches_found"] == 0


@pytest.mark.asyncio
async def test_cross_vendor_combination_forbidden():
    """Rule 5 & 20: Cross-vendor combination is forbidden.
    Invoice: Google Cloud $6,750
    Bank entries:
    - GitHub $1,980
    - Adobe $840
    - Google Cloud $1,637.50
    - Google Cloud $2,292.50
    Total sum equals exactly $6,750.00.
    The engine MUST reject combining across vendors and report rejected candidate.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create Google Cloud invoice
        inv_res = await client.post(
            "/api/invoices/",
            json={"vendor_name": "Google Cloud", "amount": 6750.00, "due_date": "2026-09-30"},
        )
        assert inv_res.status_code == 201
        invoice_id = inv_res.json()["id"]

        # Create transactions totaling $6,750 but belonging to 3 different vendors
        await client.post("/api/ledger/", json={"transaction_date": "2026-09-10", "received_amount": 1980.00, "description": "GitHub Enterprise"})
        await client.post("/api/ledger/", json={"transaction_date": "2026-09-12", "received_amount": 840.00, "description": "Adobe Creative Cloud"})
        await client.post("/api/ledger/", json={"transaction_date": "2026-09-14", "received_amount": 1637.50, "description": "Google Cloud Pymt A"})
        await client.post("/api/ledger/", json={"transaction_date": "2026-09-16", "received_amount": 2292.50, "description": "Google Cloud Pymt B"})

        # Scan for multi matches
        scan_res = await client.post("/api/reconciliation/multi-match/scan")
        assert scan_res.status_code == 200
        data = scan_res.json()

        # Must NOT match because vendors differ!
        assert data["matches_found"] == 0
        assert len(data["candidates"]) == 0

        # Must report in rejected_candidates
        assert len(data.get("rejected_candidates", [])) >= 1
        rejected = data["rejected_candidates"][0]
        assert rejected["status"] == "REJECTED_CANDIDATE"
        assert rejected["confidence"] == 0
        assert "different vendors" in rejected["reason"]
        assert rejected["requires_human_review"] is True


@pytest.mark.asyncio
async def test_ambiguous_matches_flagged_for_human_review():
    """Rule 21: Ambiguous matches requiring human review.
    When multiple valid combinations exist for the same invoice,
    the engine MUST NOT arbitrarily select one.
    It returns AMBIGUOUS_REVIEW with both combinations.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create an invoice for $1000 for Datadog
        inv_res = await client.post(
            "/api/invoices/",
            json={"vendor_name": "Datadog APM", "amount": 1000.00, "due_date": "2026-09-30"},
        )
        assert inv_res.status_code == 201

        # Combination A: $600 + $400 for Datadog
        await client.post("/api/ledger/", json={"transaction_date": "2026-09-10", "received_amount": 600.00, "description": "Datadog Tranche 1"})
        await client.post("/api/ledger/", json={"transaction_date": "2026-09-12", "received_amount": 400.00, "description": "Datadog Tranche 2"})

        # Combination B: $700 + $300 for Datadog
        await client.post("/api/ledger/", json={"transaction_date": "2026-09-14", "received_amount": 700.00, "description": "Datadog Option B1"})
        await client.post("/api/ledger/", json={"transaction_date": "2026-09-16", "received_amount": 300.00, "description": "Datadog Option B2"})

        scan_res = await client.post("/api/reconciliation/multi-match/scan")
        assert scan_res.status_code == 200
        data = scan_res.json()

        # Prohibits arbitrary automatic selection
        assert data["matches_found"] == 0
        assert len(data.get("ambiguous_matches", [])) == 1
        ambiguous = data["ambiguous_matches"][0]
        assert ambiguous["status"] == "AMBIGUOUS_REVIEW"
        assert ambiguous["requires_human_review"] is True
        assert len(ambiguous["combinations"]) >= 2


@pytest.mark.asyncio
async def test_split_payments_require_human_approval_and_never_auto_approved():
    """Mandatory Policy Test:
    1. Multi-transaction split payments are NEVER auto-approved by the autonomous agent.
    2. Split payments are routed to the Split Matching queue with requires_human_review=True and PENDING_HUMAN_APPROVAL.
    3. The invoice remains in exception_human_review until a human approves via apply_multi_match.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Create invoice for $1,200
        inv_res = await client.post(
            "/api/invoices/",
            json={"vendor_name": "HubSpot Inc", "amount": 1200.00, "due_date": "2026-10-15"},
        )
        assert inv_res.status_code == 201
        invoice_id = inv_res.json()["id"]

        # Create 2 split payments ($800 and $400)
        await client.post(
            "/api/ledger/",
            json={"transaction_date": "2026-10-01", "received_amount": 800.00, "description": "HubSpot Wire Tranche 1"},
        )
        await client.post(
            "/api/ledger/",
            json={"transaction_date": "2026-10-05", "received_amount": 400.00, "description": "HubSpot Wire Tranche 2"},
        )

        # 1. Run autonomous reconciliation
        recon_res = await client.post("/api/agent/run-reconciliation")
        assert recon_res.status_code == 200

        # The invoice MUST NOT be marked as paid automatically!
        inv_after_agent = (await client.get(f"/api/invoices/{invoice_id}")).json()
        assert inv_after_agent["status"] == "exception_human_review"

        # 2. Check multi-match scan
        scan_res = await client.post("/api/reconciliation/multi-match/scan")
        assert scan_res.status_code == 200
        data = scan_res.json()
        assert data["matches_found"] == 1
        candidate = data["candidates"][0]

        # Verify candidate requires human approval
        assert candidate["requires_human_review"] is True
        assert candidate["status"] == "PENDING_HUMAN_APPROVAL"
        assert "[Human Approval Required]" in candidate["reasoning"]

        # 3. Only when human explicitly calls apply does it reconcile to PAID
        ledger_ids = [t["id"] for t in candidate["transactions"]]
        apply_res = await client.post(
            "/api/reconciliation/multi-match/apply",
            json={"invoice_id": invoice_id, "ledger_ids": ledger_ids, "notes": "Approved by CFO"},
        )
        assert apply_res.status_code == 200

        # Verified paid after human approval
        inv_final = (await client.get(f"/api/invoices/{invoice_id}")).json()
        assert inv_final["status"] == "paid"
