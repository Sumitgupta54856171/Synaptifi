"""Extraction should still work without a configured cloud client."""
import asyncio
import shutil
from unittest.mock import AsyncMock, Mock

import pymupdf as fitz
import pytest

from backend.ai import llm_provider
from backend.db.database import AsyncSessionLocal, init_db
from backend.db.models import User
from backend.documents import bank_extractor as bank, file_extractor as invoice


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    monkeypatch.delenv("FIREWORKS_API_KEY", raising=False)


def test_empty_configuration(monkeypatch):
    assert llm_provider.get_fireworks_llm() is None
    monkeypatch.setenv("FIREWORKS_API_KEY", "  ")
    assert llm_provider.get_fireworks_llm() is None


def test_fireworks_only(monkeypatch):
    client = Mock()
    monkeypatch.setattr(llm_provider, "ChatOpenAI", client)
    monkeypatch.setenv("FIREWORKS_API_KEY", " test-only ")
    monkeypatch.setenv("FIREWORKS_MODEL", " ")
    llm_provider.get_fireworks_llm()
    options = client.call_args.kwargs
    assert options["api_key"] == "test-only"
    assert options["base_url"] == "https://api.fireworks.ai/inference/v1"
    assert options["model"] == "accounts/fireworks/models/minimax-m3"


@pytest.mark.parametrize("value", [None, "", "invalid", "{}"])
def test_unusable_fireworks_response(monkeypatch, value):
    client = Mock()
    client.invoke.return_value.content = value
    monkeypatch.setattr(llm_provider, "get_fireworks_llm", lambda: client)
    result = bank._extract_single_page_statement("2026-09-12 Acme $525.50", None, "bank.pdf", 1)
    assert result[0].received_amount == 525.50


def sample_file(path, text):
    with fitz.open() as doc:
        page = doc.new_page(width=550, height=220)
        page.insert_text((32, 49), text, fontsize=18)
        if path.suffix == ".png":
            page.get_pixmap(dpi=150).save(path)
        elif path.stem == "scanned":
            with fitz.open() as scan:
                other = scan.new_page(width=550, height=220)
                other.insert_image(other.rect, stream=page.get_pixmap(dpi=150).tobytes())
                scan.save(path)
        else:
            doc.save(path)


@pytest.mark.parametrize("name", ["text.pdf", "scanned.pdf", "invoice.png", "invoice.csv"])
def test_local_invoice(tmp_path, name):
    path = tmp_path / name
    if name == "invoice.csv":
        path.write_text("Vendor,Invoice Number,Amount,Due Date\nAcme,INV-123,425.50,2026-10-25\n")
    else:
        if name != "text.pdf" and not shutil.which("tesseract"):
            pytest.skip("Local Tesseract required")
        sample_file(path, "Acme Supplies\nInvoice Number: INV-123\nDate: 2026-10-25\nTotal Due: $425.50")
    items = invoice.extract_invoices_from_document(str(path))
    assert [item.amount for item in items] == [425.5]


def test_blank_page_is_not_saved(tmp_path):
    path = tmp_path / "blank.pdf"
    sample_file(path, "")
    with pytest.raises(ValueError, match="No positive invoice total"):
        invoice.extract_and_persist_invoice(str(path))


async def test_extraction_and_persistence(tmp_path, monkeypatch):
    await init_db()
    async with AsyncSessionLocal.begin() as db:
        user = User(id=60771, email="extract-test@example.org", full_name="Extraction test")
        db.add(user)
        await db.flush()
        uid = user.id
    monkeypatch.setattr("backend.ai.ai_entity_resolver.get_core_brand_async", AsyncMock(return_value="acme"))
    pdf = tmp_path / "sample-invoice.pdf"
    sample_file(pdf, "Acme Supplies\nInvoice Number: INV-123\nDate: 2026-10-25\nTotal Due: $425.50")
    result = await asyncio.to_thread(invoice.extract_and_persist_invoice, str(pdf), uid)
    assert result["invoices"][0]["amount"] == 425.50
    csv = tmp_path / "deposits.csv"
    csv.write_text("Date,Description,Credit,Reference\n2026-10-25,Acme Supplies,425.50,\n")
    result = await asyncio.to_thread(bank.extract_and_persist_bank_statement, str(csv), uid)
    assert result["total_amount"] == 425.50
    assert result["transactions"][0]["user_id"] == uid


@pytest.mark.parametrize("name", ["statement.pdf", "scanned.pdf", "statement.png"])
def test_local_statement(tmp_path, name):
    if name != "statement.pdf" and not shutil.which("tesseract"):
        pytest.skip("Local Tesseract required")
    path = tmp_path / name
    sample_file(path, "2026-10-25 Acme Supplies $425.50")
    entries = bank.extract_transactions_from_bank_file(str(path))
    assert [item.received_amount for item in entries] == [425.50]
    assert entries[0].transaction_date == "2026-10-25"


def test_unreadable_bank_upload(tmp_path):
    path = tmp_path / "blank.pdf"
    sample_file(path, "")
    with pytest.raises(ValueError, match="No bank transactions"):
        bank.extract_and_persist_bank_statement(str(path))


def test_fireworks_invoice_and_bank(monkeypatch, tmp_path):
    client = Mock()
    monkeypatch.setattr(llm_provider, "get_fireworks_llm", lambda: client)
    client.invoke.return_value.content = (
        '{"vendor_name":"Acme","invoice_date":"2026-09-25","invoice_number":"A1","amount":250}'
    )
    pdf = tmp_path / "invoice.pdf"
    sample_file(pdf, "Acme Invoice A1\nIssued 2026-09-25\nTotal due in USD 250")
    assert invoice.extract_invoices_from_document(str(pdf))[0].invoice_number == "A1"
    client.invoke.return_value.content = (
        '{"transactions":[{"transaction_date":"2026-09-25","description":"Acme","received_amount":250}]}'
    )
    rows = bank._extract_single_page_statement("Acme 25 Sep 2026 USD 250", None, "bank.pdf", 1)
    assert rows[0].received_amount == 250
    client.invoke.return_value.content = '{"transactions":[]}'
    assert bank._extract_single_page_statement("2026-09-25 debit $250.00", None, "bank.pdf", 1) == []
    assert client.invoke.call_count == 3


def test_fireworks_csv_columns(monkeypatch):
    client = Mock()
    monkeypatch.setattr(llm_provider, "get_fireworks_llm", lambda: client)
    headers = ["A", "B", "C"]
    rows = [["Example", "2026-06-01", "75.00"]]
    client.invoke.return_value.content = (
        '{"amount_col_idx":2,"vendor_col_idx":0,"date_col_idx":1,"data_start_row_idx":1}'
    )
    mapping = invoice._discover_schema_mapping_with_ai(headers, rows, 3)
    assert (mapping.amount_col_idx, mapping.vendor_col_idx, mapping.date_col_idx) == (2, 0, 1)
    client.invoke.return_value.content = (
        '{"amount_col_idx":2,"desc_col_idx":0,"date_col_idx":1,"data_start_row_idx":1}'
    )
    columns = bank._discover_bank_csv_schema(headers, rows, 3)
    assert (columns["amount_col_idx"], columns["desc_col_idx"], columns["date_col_idx"]) == (2, 0, 1)
    assert client.invoke.call_count == 2
