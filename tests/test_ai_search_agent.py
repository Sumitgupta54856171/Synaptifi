"""Integration and unit tests for AutoCFO AI Search Agent and Find Invoice APIs."""

from datetime import date
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from backend.main import app
from backend.db.database import engine, init_db, AsyncSessionLocal
from backend.db.models import Invoice, BankLedger, InvoiceStatus
from backend.ai.ai_search_agent import (
    detect_language,
    extract_dates_from_text,
    extract_amount_from_text,
    run_ai_search_agent,
)


@pytest.fixture(autouse=True)
async def setup_database():
    """Reset database tables before each test."""
    await init_db()
    async with engine.begin() as conn:
        await conn.execute(text("TRUNCATE TABLE invoices, bank_ledger RESTART IDENTITY CASCADE;"))
    yield


def test_detect_language():
    """Verify language detection for Hinglish and English."""
    assert detect_language("Acme Supplies payment kitni hai aur kya sabhi approved hai") == "hinglish"
    assert detect_language("fire invoice hai ya nahi") == "hinglish"
    assert detect_language("What is the payment status for AWS?") == "english"


def test_extract_dates_from_text():
    """Verify regex extraction of diverse date formats."""
    dates = extract_dates_from_text("payment on 2026-09-15 and also 13/10/2026")
    assert "2026-09-15" in dates

    text_dates = extract_dates_from_text("due on 15 September 2026")
    assert "2026-09-15" in text_dates


def test_extract_amount_from_text():
    """Verify amount extraction from strings."""
    assert extract_amount_from_text("payment is $1,250.50 for the vendor") == 1250.50
    assert extract_amount_from_text("invoice of 500 dollars due today") == 500.0


@pytest.mark.asyncio
async def test_ai_search_agent_vendor_payment_and_approval():
    """Test full AI search agent answering:
    'this vendro this date payment kitni hai aurr kya sabhi approved hai ya nahi ya fire invoice hai ya nahi'
    """
    async with AsyncSessionLocal() as session:
        # Create bank ledger entry
        ledger_entry = BankLedger(
            transaction_date=date(2026, 9, 15),
            received_amount=1250.50,
            description="ACH DEP Acme Supplies INV-101",
            is_matched=True,
        )
        session.add(ledger_entry)
        await session.commit()
        await session.refresh(ledger_entry)

        # Create paid invoice
        inv = Invoice(
            vendor_name="Acme Supplies",
            amount=1250.50,
            due_date=date(2026, 9, 15),
            status=InvoiceStatus.PAID.value,
            matched_ledger_id=ledger_entry.id,
            reasoning="Exact vendor, date, and amount match.",
        )
        session.add(inv)
        await session.commit()

        # Run AI search agent
        query = "Acme Supplies 2026-09-15 payment kitni hai aurr kya sabhi approved hai ya nahi ya fire invoice hai ya nahi"
        res = await run_ai_search_agent(session, query)

        assert res["summary"]["has_matching_invoice"] is True
        assert res["summary"]["total_invoices"] == 1
        assert res["summary"]["total_amount"] == 1250.50
        assert res["summary"]["all_approved"] is True
        assert res["summary"]["approved_count"] == 1
        assert res["summary"]["pending_count"] == 0
        assert res["summary"]["has_exceptions_or_flags"] is False
        assert len(res["invoices"]) == 1
        assert len(res["matched_transactions"]) == 1

        # Check answers within the generated AI answer
        ai_ans = res["ai_answer"]
        assert "1,250.50" in ai_ans
        assert "approved" in ai_ans.lower()
        assert "fire" in ai_ans.lower() or "discrepancy" in ai_ans.lower()


@pytest.mark.asyncio
async def test_ai_search_agent_detects_fire_invoice_and_pending():
    """Test detecting unapproved and exception (fire) invoices."""
    async with AsyncSessionLocal() as session:
        # Create an exception invoice (fire invoice)
        inv1 = Invoice(
            vendor_name="Google Cloud",
            amount=3500.00,
            due_date=date(2026, 9, 20),
            status=InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
            reasoning="Price discrepancy flagged: $3500 vs $3000 statement.",
        )
        # Create a pending invoice
        inv2 = Invoice(
            vendor_name="Google Cloud",
            amount=1500.00,
            due_date=date(2026, 9, 25),
            status=InvoiceStatus.PENDING.value,
        )
        session.add_all([inv1, inv2])
        await session.commit()

        query = "Google vendor ki payment kitni hai aur kya sabhi approved hai ya fire invoice hai ya nahi"
        res = await run_ai_search_agent(session, query)

        assert res["summary"]["total_invoices"] == 2
        assert res["summary"]["total_amount"] == 5000.00
        assert res["summary"]["all_approved"] is False
        assert res["summary"]["pending_count"] == 1
        assert res["summary"]["exception_count"] == 1
        assert res["summary"]["has_exceptions_or_flags"] is True

        ai_ans = res["ai_answer"]
        assert "5,000.00" in ai_ans
        # Should flag that not all are approved
        assert "nahi" in ai_ans.lower() or "not" in ai_ans.lower()
        # Should flag the fire/exception invoice
        assert "fire" in ai_ans.lower() or "discrepancy" in ai_ans.lower() or "exception" in ai_ans.lower()


@pytest.mark.asyncio
async def test_api_search_ai_query_endpoint():
    """Test POST /api/search/ai-query API endpoint."""
    async with AsyncSessionLocal() as session:
        inv = Invoice(
            vendor_name="Microsoft Azure",
            amount=850.00,
            due_date=date(2026, 9, 18),
            status=InvoiceStatus.PENDING.value,
        )
        session.add(inv)
        await session.commit()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:

        # Query search agent
        query_payload = {
            "query": "Microsoft 2026-09-18 payment kitni hai aur kya sabhi approved hai ya nahi",
        }
        response = await client.post("/api/search/ai-query", json=query_payload)
        assert response.status_code == 200
        data = response.json()
        assert data["query"] == query_payload["query"]
        assert data["summary"]["total_invoices"] == 1
        assert data["summary"]["total_amount"] == 850.00
        assert data["summary"]["all_approved"] is False
        assert len(data["invoices"]) == 1
        assert "ai_answer" in data
        assert len(data["suggested_followups"]) > 0


@pytest.mark.asyncio
async def test_api_search_suggestions_endpoint():
    """Test GET /api/search/suggestions API endpoint."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/search/suggestions")
        assert response.status_code == 200
        suggestions = response.json()
        assert isinstance(suggestions, list)
        assert len(suggestions) >= 4
        assert any("payment kitni hai" in s for s in suggestions)
