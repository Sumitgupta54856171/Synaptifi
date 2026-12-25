import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from backend.main import app
from backend.db.database import engine, init_db


@pytest.fixture(autouse=True)
async def setup_database():
    """Reset database tables before test."""
    await init_db()
    async with engine.begin() as conn:
        await conn.execute(text("TRUNCATE TABLE invoices, bank_ledger RESTART IDENTITY CASCADE;"))
    yield


@pytest.mark.asyncio
async def test_reconciliation_does_not_generate_email_until_human_clicks_review():
    """Verify that:
    1. During reconciliation, draft_email_content is NOT generated (remains None).
    2. Calling POST /api/exceptions/{id}/generate-email generates and returns the email draft.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Create an invoice with NO matching bank transaction
        inv_res = await client.post(
            "/api/invoices/",
            json={"vendor_name": "Datadog APM", "amount": 1250.00, "due_date": "2026-10-15"},
        )
        assert inv_res.status_code == 201
        invoice_id = inv_res.json()["id"]

        # 2. Run reconciliation
        recon_res = await client.post("/api/agent/run-reconciliation")
        assert recon_res.status_code == 200
        recon_data = recon_res.json()
        assert recon_data["exceptions"] == 1

        # 3. Check invoice in DB / API: Status is exception_human_review, but draft_email_content MUST BE None!
        get_inv = await client.get(f"/api/invoices/{invoice_id}")
        assert get_inv.status_code == 200
        inv_data = get_inv.json()
        assert inv_data["status"] == "exception_human_review"
        assert inv_data["draft_email_content"] is None, "Draft email MUST NOT be generated during reconciliation"

        # 4. Human clicks 'Review Email' -> calls POST /api/exceptions/{id}/generate-email
        gen_res = await client.post(f"/api/exceptions/{invoice_id}/generate-email")
        assert gen_res.status_code == 200
        gen_data = gen_res.json()
        assert gen_data["invoice_id"] == invoice_id
        assert gen_data["vendor_name"] == "Datadog APM"
        assert "billing@datadogapm.com" in gen_data["vendor_email"]
        assert len(gen_data["draft_email_content"]) > 20
        assert "Payment Discrepancy" in gen_data["draft_email_content"]

        # 5. Check invoice in DB / API: Now draft_email_content is populated
        get_inv_after = await client.get(f"/api/invoices/{invoice_id}")
        assert get_inv_after.status_code == 200
        inv_after_data = get_inv_after.json()
        assert inv_after_data["draft_email_content"] is not None
        assert "Payment Discrepancy" in inv_after_data["draft_email_content"]
