"""AI Bank Statement & Transaction Extractor for SynaptiFi.

Supports Multi-Page PDF Bank Statements, Images (PNG, JPG, JPEG), and CSV Exports.
Uses PyMuPDF (`fitz` / `pymupdf`) for document parsing and Fireworks
for structured extraction of incoming deposits, wire transfers, and ACH credits.

Persists each extracted transaction to PostgreSQL (`bank_ledger` table) with is_matched=False.
Uses a NullPool async engine to prevent asyncio event-loop conflicts.
"""

import asyncio
import base64
import csv
from datetime import date, datetime
import io
import logging
import os
import re
import threading
from typing import Any, Dict, List, Optional

try:
    import pymupdf as fitz
except ImportError:
    import fitz

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from backend.db.database import DATABASE_URL
from backend.documents import fireworks, local_ocr
from backend.documents import statement_columns as columns
from backend.documents.file_extractor import clean_amount_value, _detect_csv_delimiter, is_date_pattern
from backend.db.models import BankLedger

logger = logging.getLogger("autocfo.bank_extractor")


class ExtractedBankTransaction(BaseModel):
    """Structured schema for an extracted bank transaction."""
    transaction_date: str = Field(..., description="Transaction or deposit date formatted strictly as YYYY-MM-DD")
    received_amount: float = Field(..., description="Transaction or deposit amount as a positive float number")
    description: str = Field(..., description="Description, memo, counterparty/vendor name, or transaction notes")
    reference_id: Optional[str] = Field(default=None, description="Check number or reference ID if present")


class BankCSVMapping(BaseModel):
    amount_col_idx: int
    date_col_idx: int
    desc_col_idx: int
    data_start_row_idx: int = Field(ge=0, le=1)


class BankStatementBatchExtraction(BaseModel):
    """Batch container for multi-transaction statement extraction."""
    transactions: List[ExtractedBankTransaction] = Field(
        default_factory=list,
        description="List of all bank deposit/payment transactions identified in the document",
    )


def _page_to_base64_image(page: fitz.Page) -> Optional[str]:
    """Render a single PDF page to a base64 encoded PNG image."""
    try:
        pix = page.get_pixmap(dpi=150)
        return base64.b64encode(pix.tobytes("png")).decode("utf-8")
    except Exception as err:
        logger.warning("Failed to render statement page to image: %s", err)
        return None


def _normalize_date_str(date_str: str, day_first=False) -> str:
    """Normalize various date formats into standard YYYY-MM-DD."""
    cleaned = (date_str or "").strip().strip(",").strip()
    # YYYY-MM-DD
    if re.match(r"^\d{4}-\d{2}-\d{2}$", cleaned):
        return cleaned

    # MM/DD/YYYY or M/D/YYYY
    match_slash = re.match(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$", cleaned)
    if match_slash:
        m, d, y = int(match_slash.group(1)), int(match_slash.group(2)), int(match_slash.group(3))
        if m > 12 or (day_first and d <= 12):
            d, m = m, d
        return f"{y:04d}-{m:02d}-{d:02d}"

    # MM/DD/YY
    match_short_yr = re.match(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{2})$", cleaned)
    if match_short_yr:
        m, d, y = int(match_short_yr.group(1)), int(match_short_yr.group(2)), int(match_short_yr.group(3))
        if m > 12 or (day_first and d <= 12):
            d, m = m, d
        full_yr = 2000 + y if y < 70 else 1900 + y
        return f"{full_yr:04d}-{m:02d}-{d:02d}"

    # Textual dates: "Oct 15, 2026", "15 Oct 2026", "October 15 2026"
    for fmt in ("%b %d, %Y", "%b %d %Y", "%B %d, %Y", "%B %d %Y", "%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(cleaned, fmt).strftime("%Y-%m-%d")
        except ValueError:
            pass

    return date.today().isoformat()


def _discover_bank_csv_schema(
    headers: List[str],
    sample_rows: List[List[str]],
    num_cols: int,
) -> Dict[str, int]:
    """Inspects headers and first 2-3 sample rows to map columns to Bank Ledger Schema."""
    amount_col = -1
    date_col = -1
    desc_col = -1
    ref_col = -1
    data_start = 1 if headers else 0

    if headers:
        lowered = [re.sub(r"[^\w]", "", h.lower()) for h in headers]

        # Check deposit / credit / amount keywords
        amount_kws = ["deposit", "credit", "received", "amountcredit", "amount", "total", "value", "net", "gross"]
        for kw in amount_kws:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 4 and kw in h):
                    amount_col = idx
                    break
            if amount_col != -1:
                break

        # Check date keywords
        date_kws = ["transactiondate", "transdate", "postdate", "postingdate", "date", "day"]
        for kw in date_kws:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    date_col = idx
                    break
            if date_col != -1:
                break

        # Check description keywords
        desc_kws = ["description", "memo", "payee", "details", "narrative", "name", "particulars"]
        for kw in desc_kws:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    desc_col = idx
                    break
            if desc_col != -1:
                break

        # Check reference keywords
        ref_kws = ["reference", "refid", "refno", "checkno", "checknum", "transid"]
        for kw in ref_kws:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    ref_col = idx
                    break
            if ref_col != -1:
                break

    # Sample row inspection fallback
    if sample_rows:
        for c in range(num_cols):
            vals = [row[c].strip() for row in sample_rows if len(row) > c and row[c].strip()]
            if not vals:
                continue
            if amount_col == -1 or amount_col == c:
                valid_amts = [clean_amount_value(v) for v in vals]
                if any(a > 0 for a in valid_amts) and not any(is_date_pattern(v) for v in vals):
                    amount_col = c
            if date_col == -1 and any(is_date_pattern(v) for v in vals):
                date_col = c
            if desc_col == -1 and c not in (amount_col, date_col):
                if any(len(v) > 3 and not is_date_pattern(v) and clean_amount_value(v) == 0.0 for v in vals):
                    desc_col = c

    if sample_rows:
        try:
            prompt = (
                "You are an AI Bank Data Auditor for SynaptiFi. Map the custom CSV columns to the Bank Ledger Schema.\n"
                "BACKEND TARGET SCHEMA:\n"
                "- amount_col_idx: Column index with deposit/credit/transaction amount (float > 0)\n"
                "- date_col_idx: Column index with transaction date\n"
                "- desc_col_idx: Column index with description, memo, payee\n"
                f"COLUMNS: {headers if headers else 'None (Headless)'}\n"
                f"SAMPLE ROWS:\n"
            )
            for i, r in enumerate(sample_rows[:3]):
                prompt += f"Row {i}: {r}\n"
            prompt += '\nRespond ONLY with JSON: {"amount_col_idx": <int>, "date_col_idx": <int>, "desc_col_idx": <int>, "data_start_row_idx": <0 or 1>}'

            mapped = fireworks.extract(prompt, BankCSVMapping,
                "Identify the credit, date and description columns. Never use debit or balance as credit.")
            if mapped:
                data = mapped.model_dump()
                ai_amt = int(data.get("amount_col_idx", -1))
                ai_date = int(data.get("date_col_idx", -1))
                ai_desc = int(data.get("desc_col_idx", -1))
                ai_start = int(data.get("data_start_row_idx", 1 if headers else 0))

                # Verify amount column contains numeric data
                if 0 <= ai_amt < num_cols and sample_rows:
                    if any(clean_amount_value(row[ai_amt]) > 0 for row in sample_rows if len(row) > ai_amt):
                        amount_col = ai_amt
                if 0 <= ai_date < num_cols:
                    date_col = ai_date
                if 0 <= ai_desc < num_cols:
                    desc_col = ai_desc
                data_start = ai_start
        except Exception as exc:
            logger.warning("Bank CSV Fireworks schema mapping failed: %s. Using heuristic.", exc)

    return {
        "amount_col_idx": amount_col,
        "date_col_idx": date_col,
        "desc_col_idx": desc_col,
        "ref_col_idx": ref_col,
        "data_start_row_idx": data_start,
    }


def _parse_csv_bank_statement(file_path: str) -> List[ExtractedBankTransaction]:
    """Parse a CSV bank export file into structured bank transactions using AI Schema Discovery."""
    results: List[ExtractedBankTransaction] = []
    
    # Try reading with multiple encodings
    content = ""
    for enc in ("utf-8-sig", "utf-8", "latin-1", "cp1252", "iso-8859-1"):
        try:
            with open(file_path, "r", encoding=enc) as f:
                content = f.read()
            if content:
                break
        except (UnicodeDecodeError, Exception):
            continue

    if not content:
        return results

    lines = [line for line in content.splitlines() if line.strip()]
    if not lines:
        return results

    delim = _detect_csv_delimiter(lines)
    logger.info("Bank CSV parser detected delimiter '%s' for '%s'", repr(delim), os.path.basename(file_path))

    reader = csv.reader(lines, delimiter=delim)
    all_rows = [row for row in reader if any(cell.strip() for cell in row)]
    if not all_rows:
        return results

    # Search first 5 rows for header
    header_idx = -1
    for i, row in enumerate(all_rows[:5]):
        row_str = " ".join(c.lower() for c in row)
        if any(kw in row_str for kw in ("amount", "credit", "deposit", "date", "desc", "memo", "total")):
            header_idx = i
            break

    if header_idx != -1:
        headers = [c.strip() for c in all_rows[header_idx]]
        sample_rows = all_rows[header_idx + 1 : header_idx + 4]
        data_rows = all_rows[header_idx + 1 :]
    else:
        headers = []
        sample_rows = all_rows[:3]
        data_rows = all_rows

    num_cols = max(len(r) for r in all_rows)
    schema_map = _discover_bank_csv_schema(headers, sample_rows, num_cols)

    amount_col = schema_map["amount_col_idx"]
    date_col = schema_map["date_col_idx"]
    desc_col = schema_map["desc_col_idx"]
    ref_col = schema_map["ref_col_idx"]

    credit = columns.header(headers, "credit", "creditamount", "amountcredit", "deposit", "deposits", "depositamount")
    debit = columns.header(headers, "debit", "debitamount", "withdrawal", "withdrawals", "withdrawalamount")
    direction = columns.header(headers, "drcr", "crdr", "type", "transactiontype", "debitcredit")
    if credit >= 0:
        amount_col = credit
    elif debit >= 0 and columns.header(headers, "amount", "transactionamount", "received") < 0:
        return []
    posted = columns.header(headers, "transactiondate", "postingdate", "date")
    if posted >= 0:
        date_col = posted
    first_day = columns.day_first(data_rows, date_col)
    for row in data_rows:
        if not 0 <= amount_col < len(row) or amount_col in (ref_col, date_col, desc_col, debit):
            continue
        if 0 <= direction < len(row) and row[direction].strip().lower() in {"dr", "debit", "withdrawal"}:
            continue
        if 0 <= debit < len(row) and clean_amount_value(row[debit]) != 0:
            continue
        if re.search(r"\b(?:dr|debit)\b", row[amount_col], re.I):
            continue
        amt = clean_amount_value(row[amount_col])
        if amt <= 0.0:
            continue

        # Extract date
        raw_date = ""
        if 0 <= date_col < len(row):
            raw_date = row[date_col].strip()
        if not raw_date or not is_date_pattern(raw_date):
            for cell in row:
                if is_date_pattern(cell):
                    raw_date = cell.strip()
                    break
        clean_date = _normalize_date_str(raw_date, first_day) if raw_date else None
        if not columns.iso_date(clean_date):
            continue

        # Extract description
        raw_desc = ""
        if 0 <= desc_col < len(row):
            raw_desc = row[desc_col].strip()
        if not raw_desc or raw_desc.upper() in ("N/A", "NONE", "NULL"):
            raw_desc = "Bank Deposit"

        ref_id = None
        if 0 <= ref_col < len(row):
            ref_id = row[ref_col].strip() or None

        results.append(
            ExtractedBankTransaction(
                transaction_date=clean_date,
                received_amount=round(abs(amt), 2),
                description=raw_desc,
                reference_id=ref_id,
            )
        )

    logger.info("Successfully parsed %d bank transaction(s) from CSV.", len(results))
    return results


def _fallback_regex_bank_extractor(text: str, filename: str) -> List[ExtractedBankTransaction]:
    """Heuristic fallback to extract bank transactions from raw text lines."""
    transactions: List[ExtractedBankTransaction] = []
    lines = text.splitlines()

    for line in lines:
        cleaned = line.strip()
        if not cleaned or len(cleaned) < 8 or re.search(r"\b(debit|dr|withdrawal|reversal)\b", cleaned, re.I):
            continue

        # Check for date match: YYYY-MM-DD or MM/DD/YYYY or Mon DD
        date_match = re.search(r"\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b", cleaned)
        if not date_match:
            continue

        # Check for currency amount: $1,250.00 or 1,250.00
        amount_matches = re.findall(r"\$?\s*(\d{1,6}(?:,\d{3})*\.\d{2})\b", cleaned)
        if not amount_matches:
            continue

        try:
            amt = float(amount_matches[-1].replace(",", ""))
            if amt <= 0:
                continue

            trans_date = _normalize_date_str(date_match.group(1))

            # Remove the date and amount from the line to extract the description
            desc = cleaned
            desc = desc.replace(date_match.group(0), "")
            for m in amount_matches:
                desc = desc.replace(m, "").replace("$", "")
            desc = re.sub(r"\s+", " ", desc).strip()
            desc = re.sub(r"^[,\-:\s]+|[,\-:\s]+$", "", desc)

            if len(desc) < 3:
                desc = f"Bank Transaction ({os.path.splitext(filename)[0]})"

            transactions.append(
                ExtractedBankTransaction(
                    transaction_date=trans_date,
                    received_amount=round(amt, 2),
                    description=desc[:500],
                )
            )
        except Exception:
            continue

    return transactions


def _extract_single_page_statement(
    text: str,
    page: Optional[fitz.Page],
    filename: str,
    page_num: int,
) -> List[ExtractedBankTransaction]:
    """Extract incoming payments from a digital or scanned statement."""
    text = local_ocr.page_text(text, page)
    batch = fireworks.extract(text, BankStatementBatchExtraction,
        "Extract all incoming deposits and credits with payer, memo and reference. "
        "Exclude withdrawals, debits, balances and summary rows. Return an empty transactions list "
        "if there are no incoming payments.")
    if batch is not None:
        return [item for item in batch.transactions if item.received_amount > 0]
    return _fallback_regex_bank_extractor(text, filename)


def extract_transactions_from_bank_file(file_path: str) -> List[ExtractedBankTransaction]:
    """Scan and extract all transactions across all formats (PDF, CSV, PNG, JPG, JPEG)."""
    filename = os.path.basename(file_path)
    lower_path = file_path.lower()
    is_csv = lower_path.endswith(".csv")
    is_image = lower_path.endswith((".png", ".jpg", ".jpeg"))

    # 1. CSV Bank Export Files
    if is_csv:
        logger.info("Processing CSV bank statement '%s'...", filename)
        csv_results = _parse_csv_bank_statement(file_path)
        if csv_results:
            logger.info("Parsed %d transaction(s) directly from CSV.", len(csv_results))
            return csv_results

        # A statement with no incoming payments must stay empty.
        return []

    # 2. Image Documents (.png, .jpg, .jpeg)
    if is_image:
        logger.info("Processing image bank statement '%s'...", filename)
        try:
            with fitz.open(file_path) as img_doc:
                pdf_bytes = img_doc.convert_to_pdf()
                with fitz.open("pdf", pdf_bytes) as doc:
                    page = doc[0]
                    page_text = (page.get_text("text") or "").strip()
                    txs = _extract_single_page_statement(
                        text=page_text,
                        page=page,
                        filename=filename,
                        page_num=1,
                    )
                    if txs:
                        return txs
        except Exception as img_err:
            logger.warning("Image statement conversion failed: %s", img_err)

        return _fallback_regex_bank_extractor("", filename)

    # 3. PDF Bank Statements (Multi-page inspection)
    all_transactions: List[ExtractedBankTransaction] = []
    try:
        with fitz.open(file_path) as doc:
            num_pages = len(doc)
            logger.info("Inspecting PDF bank statement '%s' containing %d page(s)...", filename, num_pages)

            for page_idx in range(num_pages):
                page_num = page_idx + 1
                page = doc[page_idx]
                page_text = (page.get_text("text") or "").strip()

                has_content = len(page_text) > 15 or len(page.get_images()) > 0
                if not has_content:
                    logger.info("Skipping empty page %d", page_num)
                    continue

                page_txs = _extract_single_page_statement(
                    text=page_text,
                    page=page,
                    filename=filename,
                    page_num=page_num,
                )
                if page_txs:
                    all_transactions.extend(page_txs)
                    logger.info("Page %d -> Extracted %d bank transaction(s)", page_num, len(page_txs))
    except Exception as exc:
        logger.error("Error inspecting pages in PDF statement '%s': %s", filename, exc, exc_info=True)
        if not all_transactions:
            all_transactions = _fallback_regex_bank_extractor("", filename)

    # Deduplicate transactions with identical date, amount, and description
    deduped: List[ExtractedBankTransaction] = []
    seen = set()
    for tx in all_transactions:
        key = (tx.transaction_date, round(tx.received_amount, 2), tx.description.strip().lower())
        if key not in seen:
            seen.add(key)
            deduped.append(tx)

    return deduped if deduped else all_transactions


_ACTIVE_BANK_EXTRACTIONS = set()
_ACTIVE_BANK_EXTRACTIONS_LOCK = threading.Lock()


async def _save_transactions_to_db(
    extracted_transactions: List[ExtractedBankTransaction],
    original_file_name: str,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> List[BankLedger]:
    """Persist all extracted bank transactions to PostgreSQL using a local NullPool engine."""
    effective_uid = user_id or 1
    engine = create_async_engine(DATABASE_URL, poolclass=NullPool)
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    saved_records: List[BankLedger] = []
    try:
        async with session_factory() as session:
            for item in extracted_transactions:
                try:
                    parsed_date = datetime.strptime(item.transaction_date, "%Y-%m-%d").date()
                except Exception:
                    parsed_date = date.today()

                desc = item.description.strip() if item.description else ""
                if not desc or desc.upper() in ("N/A", "NONE", "UNKNOWN"):
                    base_title = os.path.splitext(os.path.basename(original_file_name))[0].replace("_", " ").replace("-", " ").title()
                    desc = f"Bank Deposit ({base_title})"

                ref_clean = item.reference_id.strip() if item.reference_id else None
                if ref_clean and f"[Ref: {ref_clean}]" not in desc:
                    desc = f"{desc} [Ref: {ref_clean}]"

                # Extract AI brand at the time of bank ledger extraction
                brand = None
                try:
                    from backend.ai.ai_entity_resolver import get_core_brand_async, extract_party_from_description
                    party = extract_party_from_description(desc)
                    brand = await get_core_brand_async(party or desc)
                except Exception as brand_err:
                    logger.debug("Brand extraction skipped for bank ledger: %s", brand_err)

                new_entry = BankLedger(
                    user_id=effective_uid,
                    company_id=company_id,
                    reference_id=ref_clean,
                    transaction_date=parsed_date,
                    received_amount=round(float(item.received_amount), 2),
                    description=desc[:500],
                    ai_brand_extraction=brand or None,
                    is_matched=False,
                )
                session.add(new_entry)
                saved_records.append(new_entry)

            await session.commit()
            for record in saved_records:
                await session.refresh(record)
            return saved_records
    finally:
        await engine.dispose()


def extract_and_persist_bank_statement(file_path: str, user_id: Optional[int] = None, company_id: Optional[int] = None) -> Dict[str, Any]:
    """Coordinates bank statement extraction, database commit, and temp file cleanup.

    Returns itemized extraction outcomes for all transactions found.
    """
    with _ACTIVE_BANK_EXTRACTIONS_LOCK:
        if file_path in _ACTIVE_BANK_EXTRACTIONS:
            logger.warning("Bank file '%s' is already extracting. Skipping duplicate run.", file_path)
            return {"message": "Bank extraction already in progress", "total_extracted": 0, "transactions": []}
        _ACTIVE_BANK_EXTRACTIONS.add(file_path)

    original_filename = os.path.basename(file_path)
    logger.info("Starting AI bank statement extraction on: %s for user %s", original_filename, user_id)

    try:
        # 1. Extract all transactions from document
        transactions = extract_transactions_from_bank_file(file_path)
        if not transactions:
            raise ValueError("No bank transactions found. Upload a clearer statement or a CSV with dates and amounts.")
        logger.info("Total transactions identified from statement: %d", len(transactions))

        # 2. Persist to PostgreSQL
        saved_records = asyncio.run(_save_transactions_to_db(transactions, original_filename, user_id=user_id, company_id=company_id))
        logger.info("Successfully committed %d bank transaction(s) to PostgreSQL.", len(saved_records))

        itemized_results = [
            {
                "id": rec.id,
                "reference_id": rec.reference_id,
                "user_id": rec.user_id,
                "transaction_date": str(rec.transaction_date),
                "received_amount": rec.received_amount,
                "description": rec.description,
                "ai_brand_extraction": rec.ai_brand_extraction,
                "is_matched": rec.is_matched,
            }
            for rec in saved_records
        ]

        total_amount = round(sum(rec.received_amount for rec in saved_records), 2)

        return {
            "total_extracted": len(saved_records),
            "transactions": itemized_results,
            "total_amount": total_amount,
            "message": f"Successfully extracted and registered {len(saved_records)} bank transaction(s) to ledger.",
        }
    finally:
        with _ACTIVE_BANK_EXTRACTIONS_LOCK:
            _ACTIVE_BANK_EXTRACTIONS.discard(file_path)

        if os.path.exists(file_path):
            try:
                os.remove(file_path)
                logger.info("Cleaned up temporary bank statement file: %s", file_path)
            except OSError as err:
                logger.warning("Could not remove temp file %s: %s", file_path, err)
