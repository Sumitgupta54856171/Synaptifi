"""AI Bank Statement & Transaction Extractor for SynaptiFi.

Supports Multi-Page PDF Bank Statements, Images (PNG, JPG, JPEG), and CSV Exports.
Uses PyMuPDF (`fitz` / `pymupdf`) for document parsing and Google GenAI SDK (`gemini-2.5-flash-lite`)
for structured extraction of incoming deposits, wire transfers, and ACH credits.

Persists each extracted transaction to PostgreSQL (`bank_ledger` table) with is_matched=False.
Uses a NullPool async engine to prevent asyncio event-loop conflicts.
"""

import asyncio
import base64
import csv
from datetime import date, datetime
import io
import json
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

from database import DATABASE_URL
from gemini_client import get_gemini_client
from file_extractor import clean_amount_value, _detect_csv_delimiter, is_date_pattern
from models import BankLedger

logger = logging.getLogger("autocfo.bank_extractor")


class ExtractedBankTransaction(BaseModel):
    """Structured schema for an extracted bank transaction."""
    transaction_date: str = Field(..., description="Transaction or deposit date formatted strictly as YYYY-MM-DD")
    received_amount: float = Field(..., description="Transaction or deposit amount as a positive float number")
    description: str = Field(..., description="Description, memo, counterparty/vendor name, or transaction notes")
    reference_id: Optional[str] = Field(default=None, description="Check number or reference ID if present")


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


def _normalize_date_str(date_str: str) -> str:
    """Normalize various date formats into standard YYYY-MM-DD."""
    cleaned = date_str.strip().strip(",").strip()
    # YYYY-MM-DD
    if re.match(r"^\d{4}-\d{2}-\d{2}$", cleaned):
        return cleaned

    # MM/DD/YYYY or M/D/YYYY
    match_slash = re.match(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$", cleaned)
    if match_slash:
        m, d, y = int(match_slash.group(1)), int(match_slash.group(2)), int(match_slash.group(3))
        return f"{y:04d}-{m:02d}-{d:02d}"

    # MM/DD/YY
    match_short_yr = re.match(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{2})$", cleaned)
    if match_short_yr:
        m, d, y = int(match_short_yr.group(1)), int(match_short_yr.group(2)), int(match_short_yr.group(3))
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

    # Attempt AI refinement if available
    client = get_gemini_client()
    if client and sample_rows:
        try:
            from google.genai import types
            model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite").strip()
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

            config = types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.0,
                system_instruction="You are an enterprise schema mapping assistant. Output strictly valid JSON.",
                automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
            )
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=config,
            )
            c_text = (resp.text or "").strip()
            if "```json" in c_text:
                c_text = c_text.split("```json", 1)[1].split("```", 1)[0].strip()
            elif "```" in c_text:
                c_text = c_text.split("```", 1)[1].split("```", 1)[0].strip()
            m = re.search(r"\{[\s\S]*\}", c_text)
            if m:
                data = json.loads(m.group(0))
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
            logger.warning("Bank CSV Gemini schema mapping failed: %s. Using heuristic.", exc)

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

    for row in data_rows:
        if not any(c.strip() for c in row):
            continue

        # Extract amount with In-Row recovery
        amt = 0.0
        if 0 <= amount_col < len(row):
            amt = clean_amount_value(row[amount_col])

        if amt <= 0.0:
            for c_idx, cell in enumerate(row):
                if c_idx in (date_col, desc_col):
                    continue
                cand = clean_amount_value(cell)
                if cand > 0.0 and not is_date_pattern(cell):
                    amt = cand
                    break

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
        clean_date = _normalize_date_str(raw_date) if raw_date else date.today().isoformat()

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
        if not cleaned or len(cleaned) < 8:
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
    """Extract bank transactions from a single page's text or visual layout using Google GenAI SDK (gemini-2.5-flash-lite)."""
    client = get_gemini_client()
    if not client:
        return _fallback_regex_bank_extractor(text, filename)

    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite").strip()

    try:
        from google.genai import types

        config = types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=BankStatementBatchExtraction,
            temperature=0.0,
            system_instruction=(
                f"You are an enterprise CFO auditor for SynaptiFi. Extract all incoming bank deposits, wire transfers, "
                f"ACH credits, and transactions from Page {page_num} of this bank statement. "
                f"Extract:\n"
                f"- transaction_date: formatted strictly as YYYY-MM-DD\n"
                f"- received_amount: positive float number representing deposit or transaction amount\n"
                f"- description: transaction description, payer name, wire memo, or details\n"
                f"- reference_id: check number or reference ID if present\n"
                f"Return all identified incoming transactions."
            ),
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        )

        # 1. Text-based extraction if text is rich
        if text and len(text.strip()) > 25:
            prompt = f"Bank Statement Page {page_num} Content:\n\n{text}"
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=config,
            )
            if hasattr(resp, "parsed") and isinstance(resp.parsed, BankStatementBatchExtraction) and resp.parsed.transactions:
                return resp.parsed.transactions
            elif resp.text:
                raw_text = resp.text.strip()
                if "```json" in raw_text:
                    raw_text = raw_text.split("```json", 1)[1].split("```", 1)[0].strip()
                elif "```" in raw_text:
                    raw_text = raw_text.split("```", 1)[1].split("```", 1)[0].strip()
                data = json.loads(raw_text)
                batch = BankStatementBatchExtraction(**data)
                if batch.transactions:
                    return batch.transactions

        # 2. Vision extraction if page is available and text is sparse
        if page is not None:
            pix = page.get_pixmap(dpi=150)
            img_bytes = pix.tobytes("png")
            if img_bytes:
                part = types.Part.from_bytes(data=img_bytes, mime_type="image/png")
                prompt = (
                    f"Extract all incoming bank deposits, wire transfers, and transactions from this "
                    f"bank statement image (Page {page_num}). For each record, provide transaction_date (YYYY-MM-DD), "
                    f"received_amount (positive float), description, and reference_id."
                )
                resp = client.models.generate_content(
                    model=model_name,
                    contents=[prompt, part],
                    config=config,
                )
                if hasattr(resp, "parsed") and isinstance(resp.parsed, BankStatementBatchExtraction) and resp.parsed.transactions:
                    return resp.parsed.transactions
                elif resp.text:
                    raw_text = resp.text.strip()
                    if "```json" in raw_text:
                        raw_text = raw_text.split("```json", 1)[1].split("```", 1)[0].strip()
                    elif "```" in raw_text:
                        raw_text = raw_text.split("```", 1)[1].split("```", 1)[0].strip()
                    data = json.loads(raw_text)
                    batch = BankStatementBatchExtraction(**data)
                    if batch.transactions:
                        return batch.transactions

        return _fallback_regex_bank_extractor(text, filename)
    except Exception as exc:
        logger.warning("Gemini bank extraction on page %d failed: %s. Using heuristic fallback.", page_num, exc)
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

        # If standard CSV parsing didn't pick up columns, feed raw text to LLM
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                csv_text = f.read(15000)
            llm_results = _extract_single_page_statement(csv_text, None, filename, 1)
            if llm_results:
                return llm_results
        except Exception as e:
            logger.warning("CSV LLM fallback error: %s", e)

        return _fallback_regex_bank_extractor(csv_text, filename) if 'csv_text' in locals() else []

    # 2. Image Documents (.png, .jpg, .jpeg)
    if is_image:
        logger.info("Processing image bank statement '%s'...", filename)
        try:
            with fitz.open(file_path) as img_doc:
                pdf_bytes = img_doc.convert_to_pdf()
                with fitz.open("pdf", pdf_bytes) as doc:
                    page = doc[0]
                    page_text = page.get_text("text").strip()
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
                page_text = page.get_text("text").strip()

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
                    from ai_entity_resolver import get_core_brand_async, extract_party_from_description
                    party = extract_party_from_description(desc)
                    brand = await get_core_brand_async(party or desc)
                except Exception as brand_err:
                    logger.debug("Brand extraction skipped for bank ledger: %s", brand_err)

                new_entry = BankLedger(
                    user_id=effective_uid,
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


def extract_and_persist_bank_statement(file_path: str, user_id: Optional[int] = None) -> Dict[str, Any]:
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
        logger.info("Total transactions identified from statement: %d", len(transactions))

        # 2. Persist to PostgreSQL
        saved_records = asyncio.run(_save_transactions_to_db(transactions, original_filename, user_id=user_id))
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
