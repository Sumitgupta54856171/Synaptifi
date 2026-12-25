"""Automated tests for AutoCFO File Merge & Consolidation Engine and APIs."""

import io
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from backend.main import app
from backend.db.database import engine, init_db
from backend.documents.merger import (
    parse_invoice_csv,
    parse_bank_ledger_csv,
    consolidate_files,
    parse_date_to_iso,
)


@pytest.fixture(autouse=True)
async def setup_database():
    """Reset database tables before tests that touch DB."""
    await init_db()
    async with engine.begin() as conn:
        await conn.execute(text("TRUNCATE TABLE invoices, bank_ledger RESTART IDENTITY CASCADE;"))
    yield


def test_parse_date_to_iso():
    """Test date parsing across multiple formats."""
    assert parse_date_to_iso("2026-09-13") == "2026-09-13"
    assert parse_date_to_iso("13/09/2026") == "2026-09-13"
    assert parse_date_to_iso("09/13/2026") == "2026-09-13"
    assert parse_date_to_iso("13-09-2026") == "2026-09-13"
    assert parse_date_to_iso("Sep 13, 2026") == "2026-09-13"


def test_parse_invoice_csv():
    """Test parsing an invoice CSV with custom headers and dollar formatting."""
    csv_data = b"""Supplier,Total Due,Due Date,Bill Number,Particulars
Acme Supplies,"$1,250.50",2026-10-01,INV-1001,Office desk supplies
Globex Corp,$450.00,2026-10-05,INV-1002,Monthly cleaning
"""
    rows = parse_invoice_csv(csv_data, "file1.csv")
    assert len(rows) == 2
    assert rows[0]["vendor_name"] == "Acme Supplies"
    assert rows[0]["amount"] == 1250.50
    assert rows[0]["due_date"] == "2026-10-01"
    assert rows[0]["invoice_number"] == "INV-1001"
    assert rows[0]["source_file"] == "file1.csv"

    assert rows[1]["vendor_name"] == "Globex Corp"
    assert rows[1]["amount"] == 450.00


def test_parse_bank_ledger_csv():
    """Test parsing a bank statement CSV with custom headers."""
    csv_data = b"""Posting Date,Credit Amount,Narrative,UTR Reference
2026-09-15,1250.50,ACH Credit from Acme Supplies,UTR-99881
2026-09-16,450.00,Direct Deposit Globex,UTR-99882
"""
    rows = parse_bank_ledger_csv(csv_data, "statement.csv")
    assert len(rows) == 2
    assert rows[0]["transaction_date"] == "2026-09-15"
    assert rows[0]["received_amount"] == 1250.50
    assert "Acme Supplies" in rows[0]["description"]
    assert rows[0]["reference_id"] == "UTR-99881"
    assert rows[0]["source_file"] == "statement.csv"


def test_consolidate_files_invoices():
    """Test merging 2 invoice CSVs into a single consolidated result."""
    file1_data = b"Vendor,Amount,Date,InvoiceNo\nVendor A,100.00,2026-09-01,INV-A1\n"
    file2_data = b"Supplier Name,Total,Due Date,Ref\nVendor B,250.00,2026-09-05,INV-B2\n"

    res = consolidate_files(
        [("invoices_1.csv", file1_data), ("invoices_2.csv", file2_data)],
        merge_type="invoices",
    )

    assert res["status"] == "success"
    assert res["total_files"] == 2
    assert res["total_rows"] == 2
    assert res["total_amount"] == 350.00
    assert len(res["files_summary"]) == 2
    assert res["files_summary"][0]["filename"] == "invoices_1.csv"
    assert res["files_summary"][1]["filename"] == "invoices_2.csv"
    # Ensure CSV content starts with UTF-8 BOM
    assert res["csv_content"].startswith("\ufeffVendor Name,Amount,Due Date,Invoice Number,Description,Source File")


def test_consolidate_files_bank_ledger():
    """Test merging 2 bank ledger files."""
    file1_data = b"Txn Date,Deposit,Memo\n2026-09-01,500.00,Payment 1\n"
    file2_data = b"Date,Received,Description\n2026-09-02,300.00,Payment 2\n"

    res = consolidate_files(
        [("bank_1.csv", file1_data), ("bank_2.csv", file2_data)],
        merge_type="bank_ledger",
    )

    assert res["status"] == "success"
    assert res["total_files"] == 2
    assert res["total_rows"] == 2
    assert res["total_amount"] == 800.00
    assert "Transaction Date,Received Amount,Description,Reference ID,Source File" in res["csv_content"]


@pytest.mark.asyncio
async def test_api_merge_process_endpoint():
    """Test POST /api/merge/process with multiple files."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        file1 = ("files", ("batch1.csv", b"Vendor,Amount,Due Date\nAlpha LLC,300.00,2026-09-10\n", "text/csv"))
        file2 = ("files", ("batch2.csv", b"Supplier,Total,Date\nBeta LLC,700.00,2026-09-12\n", "text/csv"))

        response = await client.post(
            "/api/merge/process",
            files=[file1, file2],
            data={"merge_type": "invoices"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert data["total_files"] == 2
        assert data["total_rows"] == 2
        assert data["total_amount"] == 1000.00
        assert len(data["rows"]) == 2
        assert data["rows"][0]["vendor_name"] == "Alpha LLC"
        assert data["rows"][1]["vendor_name"] == "Beta LLC"


@pytest.mark.asyncio
async def test_api_merge_validation_minimum_files():
    """Test POST /api/merge/process fails if less than 2 files are uploaded."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        file1 = ("files", ("single.csv", b"Vendor,Amount\nAlpha,100\n", "text/csv"))

        response = await client.post(
            "/api/merge/process",
            files=[file1],
            data={"merge_type": "invoices"},
        )

        assert response.status_code == 400
        assert "at least 2 files" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_api_merge_download_csv_endpoint():
    """Test POST /api/merge/download-csv streams a valid downloadable CSV."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        file1 = ("files", ("stmt1.csv", b"Date,Amount,Description\n2026-09-01,150.00,Dep 1\n", "text/csv"))
        file2 = ("files", ("stmt2.csv", b"Date,Amount,Description\n2026-09-02,350.00,Dep 2\n", "text/csv"))

        response = await client.post(
            "/api/merge/download-csv",
            files=[file1, file2],
            data={"merge_type": "bank_ledger"},
        )

        assert response.status_code == 200
        assert "text/csv" in response.headers["content-type"]
        assert "attachment; filename=" in response.headers["content-disposition"]
        text_content = response.text
        assert "Transaction Date,Received Amount,Description,Reference ID,Source File" in text_content
        assert "150.00" in text_content
        assert "350.00" in text_content


@pytest.mark.asyncio
async def test_api_ledger_import_batch():
    """Test POST /api/ledger/import-batch directly inserts multiple transactions."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        payload = {
            "transactions": [
                {
                    "transaction_date": "2026-09-20",
                    "received_amount": 500.00,
                    "description": "Wire from Acme Corp",
                    "reference_id": "WIRE-001",
                },
                {
                    "transaction_date": "2026-09-21",
                    "received_amount": 750.00,
                    "description": "Check Deposit #441",
                    "reference_id": "CHK-441",
                },
            ]
        }

        response = await client.post("/api/ledger/import-batch", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert data["imported_count"] == 2

        # Verify they are now in the bank ledger list
        list_res = await client.get("/api/ledger/")
        assert list_res.status_code == 200
        ledger_items = list_res.json()
        assert len(ledger_items) == 2
        amounts = {item["received_amount"] for item in ledger_items}
        assert amounts == {500.00, 750.00}
