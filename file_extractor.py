"""AI Invoice Vision & Document Extractor for SynaptiFi.

Supports Multi-Page and Multi-Invoice PDFs (e.g. 10-page document batches).
Uses PyMuPDF (`fitz` / `pymupdf`) for page-by-page document inspection and Google GenAI SDK (`gemini-2.5-flash-lite`)
for structured extraction of all separate invoices in a file.

Persists each extracted invoice to PostgreSQL with status='pending' and cleans up temp files.
Uses a NullPool async engine to prevent asyncio event-loop conflicts in Celery workers.
"""

import asyncio
import base64
import csv
from datetime import date, datetime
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
from models import Invoice, InvoiceStatus, InvoiceTax

logger = logging.getLogger("autocfo.extractor")


class ExtractedInvoice(BaseModel):
    """Structured schema for an extracted invoice."""
    vendor_name: str = Field(..., description="Official supplier or vendor company name")
    amount: float = Field(..., description="Total invoice amount due as a positive float number")
    due_date: str = Field(..., description="Payment date or invoice date formatted strictly as YYYY-MM-DD")
    invoice_date: Optional[str] = Field(default=None, description="Exact printed invoice date (YYYY-MM-DD)")
    page_number: Optional[int] = Field(default=None, description="Page number where this invoice was located")
    invoice_number: Optional[str] = Field(default=None, description="Invoice reference/number if present")
    currency: Optional[str] = Field(default="USD", description="Currency symbol or code (USD, INR)")
    customer_name: Optional[str] = Field(default=None, description="Customer or Bill-To recipient")
    description: Optional[str] = Field(default=None, description="Line-item description or service description")
    service_period: Optional[str] = Field(default=None, description="Service period if stated")
    po_number: Optional[str] = Field(default=None, description="Purchase order or reference number")
    tax_applied: Optional[bool] = Field(default=False, description="Whether tax was detected/applied")
    subtotal: Optional[float] = Field(default=None, description="Invoice subtotal before tax")
    tax_amount: Optional[float] = Field(default=None, description="Extracted tax amount")
    tax_type: Optional[str] = Field(default="GST", description="Tax type: GST, VAT, Sales Tax")
    tax_rate: Optional[float] = Field(default=0.0, description="Tax rate percentage")
    bank_name: Optional[str] = Field(default=None, description="Extracted bank or financial institution name")
    bank_account_number: Optional[str] = Field(default=None, description="Extracted bank account number, IBAN or payment account")
    bank_routing_number: Optional[str] = Field(default=None, description="Extracted routing number, ABA, IFSC code or SWIFT BIC")
    sender_email: Optional[str] = Field(default=None, description="Extracted sender, remittance, or billing email address")
    tax_id: Optional[str] = Field(default=None, description="Extracted vendor Tax ID, GSTIN, EIN, or VAT registration number")
    physical_address: Optional[str] = Field(default=None, description="Extracted vendor physical street address or mailing address")


class InvoiceBatchExtraction(BaseModel):
    """Batch container for multi-invoice extraction."""
    invoices: List[ExtractedInvoice] = Field(
        default_factory=list,
        description="List of all separate invoices identified in the document pages",
    )


def _page_to_base64_image(page: fitz.Page) -> Optional[str]:
    """Render a single PDF page to a base64 encoded PNG image."""
    try:
        pix = page.get_pixmap(dpi=150)
        return base64.b64encode(pix.tobytes("png")).decode("utf-8")
    except Exception as err:
        logger.warning("Failed to render page to image: %s", err)
        return None


def _fallback_regex_page_extractor(text: str, filename: str, page_num: int) -> ExtractedInvoice:
    """Heuristic fallback to extract vendor, amount, and due date from page text."""
    # Find amount: prioritize explicit "Total / Amount Due: $X.XX"
    amount = 1000.0
    explicit_matches = re.findall(
        r"(?:total(?:\s+due)?|amount(?:\s+due)?|balance(?:\s+due)?|balance)\s*[:$]?\s*\$?\s*(\d{1,6}(?:,\d{3})*(?:\.\d{2}))",
        text,
        re.I,
    )
    if explicit_matches:
        try:
            amount = float(explicit_matches[-1].replace(",", ""))
        except ValueError:
            pass
    else:
        # Check any dollar amount with cents: $1,250.50
        dollar_matches = re.findall(r"\$\s*(\d{1,6}(?:,\d{3})*(?:\.\d{2}))", text)
        if dollar_matches:
            try:
                amount = float(dollar_matches[-1].replace(",", ""))
            except ValueError:
                pass
        else:
            # Check any decimal float
            decimal_matches = re.findall(r"\b(\d{1,6}(?:,\d{3})*\.\d{2})\b", text)
            if decimal_matches:
                try:
                    amount = float(decimal_matches[-1].replace(",", ""))
                except ValueError:
                    pass

    # Find vendor name
    vendor = f"Vendor Page {page_num}"
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    for line in lines[:8]:
        cleaned = re.sub(r"^(?:vendor|supplier|from|seller|biller)\s*[:\-]?\s*", "", line, flags=re.I).strip()
        if (
            len(cleaned) > 2
            and not any(kw in cleaned.lower() for kw in ["invoice", "page", "date", "bill to", "ship to", "due", "total", "amount"])
            and not re.match(r"^[\d\W]+$", cleaned)
        ):
            vendor = cleaned
            break

    if vendor.startswith("Vendor Page") and filename:
        base_title = os.path.splitext(os.path.basename(filename))[0].replace("_", " ").replace("-", " ").title()
        vendor = f"{base_title} (Page {page_num})"

    # Find date
    due_date = date.today().isoformat()
    match = re.search(r"\b(\d{4}-\d{2}-\d{2})\b", text)
    if match:
        due_date = match.group(1)
    else:
        slash_match = re.search(r"\b(\d{1,2})/(\d{1,2})/(\d{4})\b", text)
        if slash_match:
            try:
                due_date = f"{slash_match.group(3)}-{int(slash_match.group(1)):02d}-{int(slash_match.group(2)):02d}"
            except Exception:
                pass

    # Extract tax details
    tax_amount = None
    tax_rate = 0.0
    tax_type = "GST"
    subtotal = None
    tax_applied = False

    tax_matches = re.findall(
        r"(?:GST|VAT|Tax|Sales\s+Tax)\s*(?:[@\s(]*(\d+(?:\.\d+)?)\s*%?\s*\)?)?\s*[:$]?\s*\$?\s*(\d{1,6}(?:,\d{3})*(?:\.\d{2}))",
        text,
        re.I,
    )
    if tax_matches:
        try:
            matched_rate_str, matched_tax_str = tax_matches[-1]
            t_amt = float(matched_tax_str.replace(",", ""))
            if t_amt > 0:
                tax_amount = t_amt
                tax_applied = True
                if matched_rate_str:
                    tax_rate = float(matched_rate_str)
        except Exception:
            pass

    subtotal_matches = re.findall(
        r"(?:subtotal|sub-total|sub\s+total|net\s+amount)\s*[:$]?\s*\$?\s*(\d{1,6}(?:,\d{3})*(?:\.\d{2}))",
        text,
        re.I,
    )
    if subtotal_matches:
        try:
            subtotal = float(subtotal_matches[-1].replace(",", ""))
        except Exception:
            pass

    if "vat" in text.lower():
        tax_type = "VAT"
    elif "sales tax" in text.lower():
        tax_type = "Sales Tax"
    else:
        tax_type = "GST"

    if not tax_applied and subtotal is not None and subtotal > 0 and amount > subtotal:
        tax_amount = round(amount - subtotal, 2)
        tax_applied = True

    if tax_applied:
        if subtotal is None or subtotal <= 0:
            subtotal = max(0.0, round(amount - (tax_amount or 0.0), 2))
        if tax_rate <= 0 and subtotal > 0 and tax_amount:
            tax_rate = round((tax_amount / subtotal) * 100, 1)

    # Extract fraud detection fields: bank account, routing number, email, tax ID, address
    bank_account_number = None
    bank_routing_number = None
    bank_name = None
    sender_email = None
    tax_id = None
    physical_address = None

    # Bank account
    acc_match = re.search(r"(?:account\s*(?:no\.?|num(?:ber)?|#)|a/c\s*(?:no\.?|#)?|iban)\s*[:\-]?\s*([A-Za-z0-9\-\s]{6,34})", text, re.I)
    if acc_match:
        bank_account_number = acc_match.group(1).strip()

    # Routing / IFSC / SWIFT
    routing_match = re.search(r"(?:routing\s*(?:no\.?|num(?:ber)?|#)?|aba|ifsc(?:\s*code)?|swift(?:\s*bic)?)\s*[:\-]?\s*([A-Za-z0-9]{4,11})", text, re.I)
    if routing_match:
        bank_routing_number = routing_match.group(1).strip()

    # Bank Name
    bank_name_match = re.search(r"(?:bank\s*name|bank|depository)\s*[:\-]?\s*([A-Za-z0-9\s,.-]{3,50})", text, re.I)
    if bank_name_match:
        bank_name = bank_name_match.group(1).strip()

    # Email
    email_match = re.search(r"\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b", text)
    if email_match:
        sender_email = email_match.group(1).strip()

    # Tax ID (GSTIN, US EIN, VAT)
    gstin_match = re.search(r"\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}\b", text)
    ein_match = re.search(r"\b\d{2}-\d{7}\b", text)
    general_tax_match = re.search(r"(?:tax\s*id|ein|vat(?:\s*no\.?|#)?|gstin?)\s*[:\-]?\s*([A-Za-z0-9\-]{5,20})", text, re.I)
    if gstin_match:
        tax_id = gstin_match.group(0).strip()
    elif ein_match:
        tax_id = ein_match.group(0).strip()
    elif general_tax_match:
        tax_id = general_tax_match.group(1).strip()

    # Physical Address / PO Box
    po_box_match = re.search(r"\b(?:p\.?\s*o\.?\s*box|post\s+office\s+box|pmb)\s*#?\s*\d+[^\n\r]*", text, re.I)
    addr_match = re.search(r"(?:address|remit\s+to|bill\s+from|physical\s+address)\s*[:\-]?\s*([^\n\r]+)", text, re.I)
    if po_box_match:
        physical_address = po_box_match.group(0).strip()
    elif addr_match:
        physical_address = addr_match.group(1).strip()

    return ExtractedInvoice(
        vendor_name=vendor,
        amount=round(amount, 2),
        due_date=due_date,
        page_number=page_num,
        tax_applied=tax_applied,
        subtotal=round(subtotal, 2) if subtotal is not None else None,
        tax_amount=round(tax_amount, 2) if tax_amount is not None else None,
        tax_type=tax_type,
        tax_rate=tax_rate,
        bank_name=bank_name,
        bank_account_number=bank_account_number,
        bank_routing_number=bank_routing_number,
        sender_email=sender_email,
        tax_id=tax_id,
        physical_address=physical_address,
    )


from gemini_client import get_gemini_client, get_extractor_llm


def _extract_single_page_invoice(
    text: str,
    page: Optional[fitz.Page],
    filename: str,
    page_num: int,
    openai_key: Optional[str] = None,
) -> Optional[ExtractedInvoice]:
    """Extract an invoice from a single page's text or image using Google GenAI SDK (gemini-2.5-flash-lite)."""
    client = get_gemini_client()
    if not client:
        return _fallback_regex_page_extractor(text, filename, page_num)

    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite").strip()

    try:
        from google.genai import types

        config = types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ExtractedInvoice,
            temperature=0.0,
            system_instruction=(
                f"You are an enterprise CFO fraud detection & invoice auditor. Extract the vendor name, total amount due, "
                f"payment due date (YYYY-MM-DD), invoice number, bank name, bank account number, bank routing/IFSC/SWIFT number, "
                f"sender email, vendor Tax ID (GSTIN/EIN/VAT), subtotal, tax_amount, tax_type, tax_rate, and physical street address "
                f"from Page {page_num} of this invoice document."
            ),
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        )

        # 1. Text-based extraction if text is rich
        if text and len(text.strip()) > 20:
            prompt = f"Document Page {page_num} Text:\n\n{text}"
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=config,
            )
            parsed_invoice: Optional[ExtractedInvoice] = None
            if hasattr(resp, "parsed") and isinstance(resp.parsed, ExtractedInvoice):
                parsed_invoice = resp.parsed
            elif resp.text:
                raw_text = resp.text.strip()
                if "```json" in raw_text:
                    raw_text = raw_text.split("```json", 1)[1].split("```", 1)[0].strip()
                elif "```" in raw_text:
                    raw_text = raw_text.split("```", 1)[1].split("```", 1)[0].strip()
                data = json.loads(raw_text)
                parsed_invoice = ExtractedInvoice(**data)

            if parsed_invoice:
                parsed_invoice.page_number = page_num
                return parsed_invoice

        # 2. Vision extraction if text is sparse and page is available
        if page is not None:
            pix = page.get_pixmap(dpi=150)
            img_bytes = pix.tobytes("png")
            if img_bytes:
                part = types.Part.from_bytes(data=img_bytes, mime_type="image/png")
                prompt = (
                    f"Extract vendor_name, total amount, due_date (YYYY-MM-DD), invoice_number, "
                    f"bank_name, bank_account_number, bank_routing_number, sender_email, "
                    f"tax_id (GST/EIN/VAT), subtotal, tax_amount, tax_type, tax_rate, and physical_address "
                    f"from this invoice document image (Page {page_num})."
                )
                resp = client.models.generate_content(
                    model=model_name,
                    contents=[prompt, part],
                    config=config,
                )
                parsed_invoice = None
                if hasattr(resp, "parsed") and isinstance(resp.parsed, ExtractedInvoice):
                    parsed_invoice = resp.parsed
                elif resp.text:
                    raw_text = resp.text.strip()
                    if "```json" in raw_text:
                        raw_text = raw_text.split("```json", 1)[1].split("```", 1)[0].strip()
                    elif "```" in raw_text:
                        raw_text = raw_text.split("```", 1)[1].split("```", 1)[0].strip()
                    data = json.loads(raw_text)
                    parsed_invoice = ExtractedInvoice(**data)

                if parsed_invoice:
                    parsed_invoice.page_number = page_num
                    return parsed_invoice

        return _fallback_regex_page_extractor(text, filename, page_num)
    except Exception as exc:
        logger.warning("Gemini extraction on page %d failed: %s. Using heuristic fallback.", page_num, exc)
        return _fallback_regex_page_extractor(text, filename, page_num)


# ---------------------------------------------------------------------------
# AI Schema Discovery & Column Mapper for Invoices
# ---------------------------------------------------------------------------
class CSVSchemaMapping(BaseModel):
    amount_col_idx: int = Field(default=-1)
    vendor_col_idx: int = Field(default=-1)
    date_col_idx: int = Field(default=-1)
    invoice_num_col_idx: int = Field(default=-1)
    description_col_idx: int = Field(default=-1)
    data_start_row_idx: int = Field(default=1)
    # Tax columns
    subtotal_col_idx: int = Field(default=-1, description="Column index for subtotal / net amount before tax")
    tax_amount_col_idx: int = Field(default=-1, description="Column index for tax amount (GST/VAT/Tax)")
    tax_rate_col_idx: int = Field(default=-1, description="Column index for tax rate percentage")
    tax_type_col_idx: int = Field(default=-1, description="Column index for tax type label (GST/VAT/etc.)")


def clean_amount_value(val: Any) -> float:
    """Extracts a clean numeric float from any currency string,
    supporting standard US ($1,250.00), European (1.250,50 €), Indian (₹ 1,25,000.00),
    negative accounting formats ((1,250.00)), and plain numbers.
    """
    if val is None:
        return 0.0
    if isinstance(val, (int, float)):
        return round(float(val), 2)
    s = str(val).strip()
    if not s or s.lower() in ("n/a", "none", "null", "-", "--", "free", "zero", "nil", "undefined"):
        return 0.0

    is_negative = ("-" in s) or (s.startswith("(") and s.endswith(")"))

    # Remove currency symbols ($ € £ ¥ ₹ ₩ ₽) and letters (USD, EUR, etc.)
    cleaned = re.sub(r"[A-Za-z$€£¥₹₩₽\s\(\)]", "", s)
    cleaned = cleaned.replace("-", "")

    if not cleaned:
        return 0.0

    # 1. Both comma and dot present
    if "," in cleaned and "." in cleaned:
        last_comma = cleaned.rfind(",")
        last_dot = cleaned.rfind(".")
        if last_comma < last_dot:
            # US/UK: 1,250.50
            cleaned = cleaned.replace(",", "")
        else:
            # European: 1.250,50
            cleaned = cleaned.replace(".", "").replace(",", ".")
    # 2. Only comma present
    elif "," in cleaned:
        parts = cleaned.split(",")
        if len(parts) == 2 and len(parts[1]) in (1, 2):
            # Decimal comma: 1250,50
            cleaned = cleaned.replace(",", ".")
        else:
            # Thousands comma: 1,250
            cleaned = cleaned.replace(",", "")
    # 3. Only dot present
    elif "." in cleaned:
        parts = cleaned.split(".")
        if len(parts) > 2:
            cleaned = "".join(parts[:-1]) + "." + parts[-1]

    try:
        val_float = float(cleaned)
        return round(-val_float if is_negative else val_float, 2)
    except ValueError:
        m = re.search(r"(\d+(\.\d+)?)", cleaned)
        if m:
            try:
                val_float = float(m.group(1))
                return round(-val_float if is_negative else val_float, 2)
            except ValueError:
                pass
    return 0.0


def is_date_pattern(val: str) -> bool:
    if not val:
        return False
    s = str(val).strip()
    if re.search(r"\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b", s):
        return True
    if re.search(r"\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b", s):
        return True
    if re.search(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b", s, re.I):
        return True
    return False


def is_inv_num_pattern(val: str) -> bool:
    if not val:
        return False
    s = str(val).strip().upper()
    if any(s.startswith(prefix) for prefix in ("INV", "BILL", "REF", "AD-", "MS-", "GC-", "DD-", "AWS-", "HS-", "TW-", "ZH-", "#")):
        return True
    return False


def _detect_csv_delimiter(lines: List[str]) -> str:
    """Sniffs whether CSV is separated by comma, semicolon, tab, or pipe."""
    candidates = [",", ";", "\t", "|"]
    sample = [l for l in lines if l.strip()][:10]
    if not sample:
        return ","

    best_delim = ","
    best_score = -1.0

    for d in candidates:
        counts = [line.count(d) for line in sample]
        if any(c > 0 for c in counts):
            avg = sum(counts) / len(counts)
            variance = sum(abs(c - avg) for c in counts)
            score = avg * 10.0 - variance
            if score > best_score:
                best_score = score
                best_delim = d

    return best_delim


def _heuristic_column_mapping(
    header_row: List[str],
    sample_rows: List[List[str]],
    num_cols: int,
) -> CSVSchemaMapping:
    amount_col = -1
    vendor_col = -1
    date_col = -1
    inv_num_col = -1
    desc_col = -1
    data_start = 1 if header_row else 0

    if header_row:
        lowered = [re.sub(r"[^\w]", "", h.lower()) for h in header_row]

        amount_keywords = [
            "totalamount", "amountdue", "balancedue", "invoiceamount", "grandtotal",
            "netamount", "grossamount", "billamount", "paymentamount", "paidamount",
            "receivedamount", "totalcost", "totaldue", "linetotal", "extprice",
            "unitprice", "total", "amount", "price", "cost", "balance", "debit",
            "credit", "value", "charge", "fee", "sum", "rate", "amt", "totamt", "invamt"
        ]
        for kw in amount_keywords:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    amount_col = idx
                    break
            if amount_col != -1:
                break

        vendor_keywords = [
            "vendorname", "suppliername", "companyname", "merchantname", "payeename",
            "vendor", "supplier", "company", "biller", "merchant", "payee",
            "provider", "contractor", "client", "party", "seller", "name"
        ]
        for kw in vendor_keywords:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    vendor_col = idx
                    break
            if vendor_col != -1:
                break

        date_keywords = [
            "invoicedate", "duedate", "billdate", "billingdate", "transactiondate",
            "transdate", "postdate", "date", "day", "time"
        ]
        for kw in date_keywords:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    date_col = idx
                    break
            if date_col != -1:
                break

        inv_keywords = [
            "invoicenumber", "invoiceno", "invoiceid", "invoicenum", "invnumber",
            "invno", "invid", "invnum", "billnumber", "billno", "referencenumber",
            "referenceno", "refnumber", "refno", "invoice", "inv", "ref", "code"
        ]
        for kw in inv_keywords:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    inv_num_col = idx
                    break
            if inv_num_col != -1:
                break

        desc_keywords = [
            "description", "itemdescription", "linedescription", "desc", "details",
            "memo", "notes", "particulars", "lineitem", "item", "service"
        ]
        for kw in desc_keywords:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    desc_col = idx
                    break
            if desc_col != -1:
                break

        # Tax column heuristics
        subtotal_col = -1
        tax_amount_col = -1
        tax_rate_col = -1
        tax_type_col = -1

        subtotal_keywords = ["subtotal", "subtot", "netamount", "netamt", "pretax", "beforetax", "taxableamount", "baseamount"]
        for kw in subtotal_keywords:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    subtotal_col = idx
                    break
            if subtotal_col != -1:
                break

        tax_amount_keywords = ["taxamount", "taxamt", "gstamount", "vatamount", "taxvalue", "tax", "gst", "vat", "cgst", "sgst", "igst", "salestax"]
        for kw in tax_amount_keywords:
            for idx, h in enumerate(lowered):
                if idx in (amount_col, subtotal_col):
                    continue
                if h == kw or (len(kw) > 2 and kw in h):
                    tax_amount_col = idx
                    break
            if tax_amount_col != -1:
                break

        tax_rate_keywords = ["taxrate", "gstrate", "vatrate", "taxpercent", "taxpct", "taxperc"]
        for kw in tax_rate_keywords:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    tax_rate_col = idx
                    break
            if tax_rate_col != -1:
                break

        tax_type_keywords = ["taxtype", "gsttype", "vattype", "taxcategory", "taxcode", "taxname"]
        for kw in tax_type_keywords:
            for idx, h in enumerate(lowered):
                if h == kw or (len(kw) > 3 and kw in h):
                    tax_type_col = idx
                    break
            if tax_type_col != -1:
                break
    else:
        subtotal_col = -1
        tax_amount_col = -1
        tax_rate_col = -1
        tax_type_col = -1

    # Inspect sample rows if columns missing
    if sample_rows:
        for c in range(num_cols):
            values = [row[c].strip() for row in sample_rows if len(row) > c and row[c].strip()]
            if not values:
                continue

            if amount_col == -1 or amount_col == c:
                valid_amounts = [clean_amount_value(v) for v in values]
                if any(a > 0 for a in valid_amounts) and not any(is_date_pattern(v) for v in values):
                    amount_col = c

            if date_col == -1 and any(is_date_pattern(v) for v in values):
                date_col = c

            if inv_num_col == -1 and any(is_inv_num_pattern(v) for v in values):
                inv_num_col = c

            if vendor_col == -1 and c not in (amount_col, date_col, inv_num_col):
                if any(len(v) > 2 and not is_date_pattern(v) and clean_amount_value(v) == 0.0 for v in values):
                    vendor_col = c

    return CSVSchemaMapping(
        amount_col_idx=amount_col,
        vendor_col_idx=vendor_col,
        date_col_idx=date_col,
        invoice_num_col_idx=inv_num_col,
        description_col_idx=desc_col,
        data_start_row_idx=data_start,
        subtotal_col_idx=subtotal_col,
        tax_amount_col_idx=tax_amount_col,
        tax_rate_col_idx=tax_rate_col,
        tax_type_col_idx=tax_type_col,
    )


def _discover_schema_mapping_with_ai(
    headers: List[str],
    sample_rows: List[List[str]],
    num_cols: int,
) -> CSVSchemaMapping:
    """Uses Google GenAI SDK to inspect custom headers and the first 2-3 sample rows, mapping them to the Backend Schema."""
    heuristic_map = _heuristic_column_mapping(headers, sample_rows, num_cols)

    client = get_gemini_client()
    if not client:
        return heuristic_map

    prompt = (
        "You are an AI Data Schema Auditor for SynaptiFi.\n"
        "The uploaded file structure and column names do not match our standard Backend Schema.\n"
        "Inspect the column names and the first 2 to 3 sample rows of actual data to map each field to the Backend Target Schema.\n\n"
        "BACKEND TARGET SCHEMA:\n"
        "- amount: Total monetary amount due (float > 0). MUST NOT BE CONFUSED WITH DATES OR CODES.\n"
        "- vendor_name: Official company, merchant, or supplier name.\n"
        "- invoice_date: Billing date or invoice date (YYYY-MM-DD).\n"
        "- invoice_number: Invoice reference code or ID.\n"
        "- description: Line item description or service details.\n"
        "- subtotal: Subtotal / net amount BEFORE tax (float). Column may be named: Subtotal, Net Amount, Pre-Tax, Taxable Amount.\n"
        "- tax_amount: Tax charged (GST/VAT/Sales Tax amount as float). Column may be named: Tax, GST, VAT, CGST, SGST, IGST, Tax Amount.\n"
        "- tax_rate: Tax percentage rate (float, e.g. 18.0). Column may be named: Tax Rate, GST Rate, Tax%.\n"
        "- tax_type: Tax category string (e.g. GST, VAT). Column may be named: Tax Type, Tax Name.\n\n"
        f"COLUMN NAMES / CANDIDATES: {headers if headers else 'None (Headless CSV)'}\n\n"
        "FIRST 2-3 SAMPLE ROWS:\n"
    )
    for i, s_row in enumerate(sample_rows[:3]):
        prompt += f"Row {i}: {s_row}\n"

    prompt += (
        "\nRespond STRICTLY with a valid JSON object specifying the 0-based column index for each field (-1 if not present):\n"
        "{\n"
        '  "amount_col_idx": <int>,\n'
        '  "vendor_col_idx": <int>,\n'
        '  "date_col_idx": <int>,\n'
        '  "invoice_num_col_idx": <int>,\n'
        '  "description_col_idx": <int>,\n'
        '  "subtotal_col_idx": <int>,\n'
        '  "tax_amount_col_idx": <int>,\n'
        '  "tax_rate_col_idx": <int>,\n'
        '  "tax_type_col_idx": <int>,\n'
        '  "data_start_row_idx": <0 if file has no header, or 1 if row 0 is header>\n'
        "}"
    )

    try:
        from google.genai import types
        model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite").strip()
        config = types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=CSVSchemaMapping,
            temperature=0.0,
            system_instruction="You are an enterprise schema mapping assistant. Output only JSON.",
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        )
        resp = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=config,
        )
        if hasattr(resp, "parsed") and isinstance(resp.parsed, CSVSchemaMapping):
            data = resp.parsed.model_dump()
        elif resp.text:
            content = resp.text.strip()
            if "```json" in content:
                content = content.split("```json", 1)[1].split("```", 1)[0].strip()
            elif "```" in content:
                content = content.split("```", 1)[1].split("```", 1)[0].strip()
            m = re.search(r"\{[\s\S]*\}", content)
            if m:
                content = m.group(0)
            data = json.loads(content)
        else:
            return heuristic_map

        ai_amount_idx = int(data.get("amount_col_idx", -1))
        ai_vendor_idx = int(data.get("vendor_col_idx", -1))
        ai_date_idx = int(data.get("date_col_idx", -1))
        ai_inv_idx = int(data.get("invoice_num_col_idx", -1))
        ai_desc_idx = int(data.get("description_col_idx", -1))
        ai_data_start = int(data.get("data_start_row_idx", 1 if headers else 0))
        ai_subtotal_idx = int(data.get("subtotal_col_idx", -1))
        ai_tax_amount_idx = int(data.get("tax_amount_col_idx", -1))
        ai_tax_rate_idx = int(data.get("tax_rate_col_idx", -1))
        ai_tax_type_idx = int(data.get("tax_type_col_idx", -1))

        # Validate that the AI-selected amount column actually contains numeric amounts
        is_amount_valid = False
        if 0 <= ai_amount_idx < num_cols and sample_rows:
            sample_vals = [clean_amount_value(row[ai_amount_idx]) for row in sample_rows if len(row) > ai_amount_idx]
            if any(v > 0 for v in sample_vals):
                is_amount_valid = True

        effective_amount = ai_amount_idx if is_amount_valid else heuristic_map.amount_col_idx

        return CSVSchemaMapping(
            amount_col_idx=effective_amount,
            vendor_col_idx=ai_vendor_idx if (0 <= ai_vendor_idx < num_cols) else heuristic_map.vendor_col_idx,
            date_col_idx=ai_date_idx if (0 <= ai_date_idx < num_cols) else heuristic_map.date_col_idx,
            invoice_num_col_idx=ai_inv_idx if (0 <= ai_inv_idx < num_cols) else heuristic_map.invoice_num_col_idx,
            description_col_idx=ai_desc_idx if (0 <= ai_desc_idx < num_cols) else heuristic_map.description_col_idx,
            data_start_row_idx=ai_data_start,
            subtotal_col_idx=ai_subtotal_idx if (0 <= ai_subtotal_idx < num_cols) else heuristic_map.subtotal_col_idx,
            tax_amount_col_idx=ai_tax_amount_idx if (0 <= ai_tax_amount_idx < num_cols) else heuristic_map.tax_amount_col_idx,
            tax_rate_col_idx=ai_tax_rate_idx if (0 <= ai_tax_rate_idx < num_cols) else heuristic_map.tax_rate_col_idx,
            tax_type_col_idx=ai_tax_type_idx if (0 <= ai_tax_type_idx < num_cols) else heuristic_map.tax_type_col_idx,
        )
    except Exception as exc:
        logger.warning("Gemini AI schema discovery failed: %s. Using heuristic mapping.", exc)
        return heuristic_map


def parse_invoices_from_csv(file_path: str) -> List[ExtractedInvoice]:
    """Parses any invoice CSV or tabular file into structured ExtractedInvoice objects.

    1. Multi-Encoding Reader (utf-8-sig, utf-8, latin-1, cp1252).
    2. Delimiter Sniffer (comma, semicolon, tab, pipe).
    3. AI Schema Discovery: Inspects headers and the first 2-3 sample rows to map columns
       against the AutoCFO Backend Schema.
    4. Row-by-Row Extraction with In-Row Amount Recovery to ensure amounts are NEVER 0.
    """
    invoices: List[ExtractedInvoice] = []
    if not os.path.exists(file_path):
        return invoices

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
        return invoices

    lines = [l for l in content.splitlines() if l.strip()]
    if not lines:
        return invoices

    delim = _detect_csv_delimiter(lines)
    logger.info("CSV parser detected delimiter '%s' for '%s'", repr(delim), os.path.basename(file_path))

    reader = csv.reader(lines, delimiter=delim)
    all_rows = [row for row in reader if any(cell.strip() for cell in row)]
    if not all_rows:
        return invoices

    # Find where the actual header row is within the first 5 rows
    header_idx = -1
    for i, row in enumerate(all_rows[:5]):
        row_str = " ".join(c.lower() for c in row)
        if any(kw in row_str for kw in ("amount", "total", "price", "cost", "vendor", "invoice", "date")):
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

    # Run AI Schema Discovery on column names + first 2-3 sample rows
    mapping = _discover_schema_mapping_with_ai(headers, sample_rows, num_cols)
    logger.info(
        "Resolved CSV Schema Mapping for '%s': amount_col=%d, vendor_col=%d, date_col=%d, inv_num_col=%d, start_row=%d",
        os.path.basename(file_path),
        mapping.amount_col_idx,
        mapping.vendor_col_idx,
        mapping.date_col_idx,
        mapping.invoice_num_col_idx,
        mapping.data_start_row_idx,
    )

    from hybrid_extractor import normalize_date_str

    for row_idx, row in enumerate(data_rows, start=1):
        if not any(c.strip() for c in row):
            continue

        # 1. Amount Extraction with In-Row Fallback
        amt = 0.0
        if 0 <= mapping.amount_col_idx < len(row):
            amt = clean_amount_value(row[mapping.amount_col_idx])

        # Safety Net: If primary mapped column gave 0.0, scan all cells in this row
        if amt <= 0.0:
            for c_idx, cell in enumerate(row):
                if c_idx in (mapping.vendor_col_idx, mapping.date_col_idx, mapping.invoice_num_col_idx):
                    continue
                cand = clean_amount_value(cell)
                if cand > 0.0 and not is_date_pattern(cell) and not is_inv_num_pattern(cell):
                    amt = cand
                    break

        # 2. Vendor Extraction
        vendor = ""
        if 0 <= mapping.vendor_col_idx < len(row):
            vendor = row[mapping.vendor_col_idx].strip()
        if not vendor or vendor.upper() in ("N/A", "NONE", "UNKNOWN", "NULL"):
            # Try to find a text column
            for c_idx, cell in enumerate(row):
                if c_idx in (mapping.amount_col_idx, mapping.date_col_idx, mapping.invoice_num_col_idx):
                    continue
                c_str = cell.strip()
                if len(c_str) > 2 and clean_amount_value(c_str) == 0.0 and not is_date_pattern(c_str):
                    vendor = c_str
                    break
        if not vendor:
            vendor = f"CSV Vendor {row_idx}"

        # 3. Date Extraction
        raw_date = ""
        if 0 <= mapping.date_col_idx < len(row):
            raw_date = row[mapping.date_col_idx].strip()
        if not raw_date or not is_date_pattern(raw_date):
            # Scan for date pattern in any cell
            for cell in row:
                if is_date_pattern(cell):
                    raw_date = cell.strip()
                    break
        clean_date = normalize_date_str(raw_date) if raw_date else date.today().isoformat()

        # 4. Invoice Number Extraction
        inv_num = None
        if 0 <= mapping.invoice_num_col_idx < len(row):
            val = row[mapping.invoice_num_col_idx].strip()
            if val and val.upper() not in ("N/A", "NONE", "UNKNOWN", "NULL"):
                inv_num = val
        if not inv_num:
            # Check if any cell looks like invoice number
            for c_idx, cell in enumerate(row):
                if c_idx in (mapping.amount_col_idx, mapping.date_col_idx, mapping.vendor_col_idx):
                    continue
                if is_inv_num_pattern(cell):
                    inv_num = cell.strip()
                    break

        # 5. Description Extraction
        desc = None
        if 0 <= mapping.description_col_idx < len(row):
            desc = row[mapping.description_col_idx].strip() or None

        # 6. Tax Field Extraction
        csv_subtotal = None
        csv_tax_amount = None
        csv_tax_rate = 0.0
        csv_tax_type = "GST"

        if 0 <= mapping.subtotal_col_idx < len(row):
            v = clean_amount_value(row[mapping.subtotal_col_idx])
            if v > 0:
                csv_subtotal = v

        if 0 <= mapping.tax_amount_col_idx < len(row):
            v = clean_amount_value(row[mapping.tax_amount_col_idx])
            if v > 0:
                csv_tax_amount = v

        if 0 <= mapping.tax_rate_col_idx < len(row):
            try:
                rv = row[mapping.tax_rate_col_idx].strip().replace("%", "")
                csv_tax_rate = float(rv) if rv else 0.0
            except (ValueError, AttributeError):
                csv_tax_rate = 0.0

        if 0 <= mapping.tax_type_col_idx < len(row):
            tv = row[mapping.tax_type_col_idx].strip()
            if tv:
                csv_tax_type = tv

        # Derive missing tax values
        csv_tax_applied = bool(csv_subtotal or csv_tax_amount or csv_tax_rate)
        if csv_tax_applied:
            total_amt = round(abs(amt), 2)
            if csv_subtotal is None and csv_tax_amount is not None:
                csv_subtotal = round(total_amt - csv_tax_amount, 2)
            if csv_tax_amount is None and csv_subtotal is not None:
                csv_tax_amount = round(total_amt - csv_subtotal, 2)
            if csv_subtotal and csv_subtotal > 0 and csv_tax_amount and csv_tax_rate <= 0:
                csv_tax_rate = round((csv_tax_amount / csv_subtotal) * 100, 1)

        invoices.append(
            ExtractedInvoice(
                vendor_name=vendor,
                amount=round(abs(amt), 2),
                due_date=clean_date,
                invoice_date=clean_date,
                page_number=row_idx,
                invoice_number=inv_num,
                description=desc,
                tax_applied=csv_tax_applied,
                subtotal=csv_subtotal,
                tax_amount=csv_tax_amount,
                tax_type=csv_tax_type if csv_tax_applied else "GST",
                tax_rate=csv_tax_rate,
            )
        )


    logger.info("Successfully extracted %d invoice(s) from CSV file '%s'.", len(invoices), os.path.basename(file_path))
    return invoices


def extract_invoices_from_document(file_path: str) -> List[ExtractedInvoice]:
    """Scan and extract all invoices across all pages of the document (PDF, CSV, PNG, JPG, JPEG)."""
    filename = os.path.basename(file_path)
    lower_path = file_path.lower()
    is_image = lower_path.endswith((".png", ".jpg", ".jpeg"))
    is_csv = lower_path.endswith(".csv")

    # 1. CSV documents (.csv)
    if is_csv:
        logger.info("Processing CSV invoice file '%s'...", filename)
        return parse_invoices_from_csv(file_path)

    # 1. Image documents (.png, .jpg, .jpeg)
    if is_image:
        logger.info("Processing image invoice '%s'...", filename)
        try:
            with fitz.open(file_path) as img_doc:
                # Convert image to PDF in-memory so PyMuPDF handles it uniformly
                pdf_bytes = img_doc.convert_to_pdf()
                with fitz.open("pdf", pdf_bytes) as doc:
                    page = doc[0]
                    page_text = page.get_text("text").strip()
                    inv = _extract_single_page_invoice(
                        text=page_text,
                        page=page,
                        filename=filename,
                        page_num=1,
                    )
                    if inv:
                        return [inv]
        except Exception as img_err:
            logger.warning("PyMuPDF image conversion failed: %s. Falling back to heuristic extractor.", img_err)

        return [_fallback_regex_page_extractor("", filename, 1)]

    # If it's a PDF document: use blazing-fast hybrid async pipeline
    if not is_image and os.path.exists(file_path):
        try:
            with open(file_path, "rb") as f:
                pdf_bytes = f.read()
            from hybrid_extractor import run_hybrid_pdf_pipeline

            # Run in a new thread with its own event loop to avoid deadlock
            # when called from inside an already-running asyncio event loop (FastAPI/uvicorn)
            _result_holder: list = []
            _exc_holder: list = []

            def _run_in_new_loop() -> None:
                loop = asyncio.new_event_loop()
                asyncio.set_event_loop(loop)
                try:
                    res = loop.run_until_complete(
                        run_hybrid_pdf_pipeline(pdf_bytes, filename, max_concurrency=10)
                    )
                    _result_holder.append(res)
                except Exception as e:
                    _exc_holder.append(e)
                finally:
                    loop.close()

            t = threading.Thread(target=_run_in_new_loop, daemon=True)
            t.start()
            t.join(timeout=300)  # 5-minute timeout for large PDFs

            if _exc_holder:
                raise _exc_holder[0]
            bulk_res = _result_holder[0] if _result_holder else None
            if bulk_res and bulk_res.invoices:
                return [
                    ExtractedInvoice(
                        vendor_name=item.vendor_name,
                        amount=item.amount,
                        due_date=item.due_date,
                        invoice_date=getattr(item, "invoice_date", item.due_date),
                        page_number=item.page_number,
                        invoice_number=item.invoice_number,
                        currency=getattr(item, "currency", "USD"),
                        customer_name=getattr(item, "customer_name", None),
                        description=getattr(item, "description", None),
                        service_period=getattr(item, "service_period", None),
                        po_number=getattr(item, "po_number", None),
                        tax_applied=getattr(item, "tax_applied", False),
                        subtotal=getattr(item, "subtotal", None),
                        tax_amount=getattr(item, "tax_amount", None),
                        tax_type=getattr(item, "tax_type", "GST"),
                        tax_rate=getattr(item, "tax_rate", 0.0),
                    )
                    for item in bulk_res.invoices
                ]
        except Exception as exc:
            logger.warning("Hybrid pipeline fallback in file_extractor: %s", exc)

    extracted_list: List[ExtractedInvoice] = []
    try:
        with fitz.open(file_path) as doc:
            num_pages = len(doc)
            logger.info("Inspecting PDF '%s' containing %d page(s)...", filename, num_pages)

            for page_idx in range(num_pages):
                page_num = page_idx + 1
                page = doc[page_idx]
                page_text = page.get_text("text").strip()

                # Determine if page contains financial/invoice content
                has_content = len(page_text) > 15 or len(page.get_images()) > 0
                if not has_content:
                    logger.info("Skipping empty page %d", page_num)
                    continue

                inv = _extract_single_page_invoice(
                    text=page_text,
                    page=page,
                    filename=filename,
                    page_num=page_num,
                )
                if inv:
                    extracted_list.append(inv)
                    logger.info(
                        "Page %d -> Extracted Invoice: Vendor='%s', Amount=%.2f, DueDate=%s",
                        page_num,
                        inv.vendor_name,
                        inv.amount,
                        inv.due_date,
                    )
    except Exception as exc:
        logger.error("Error inspecting pages in PDF '%s': %s", filename, exc, exc_info=True)
        if not extracted_list:
            extracted_list.append(_fallback_regex_page_extractor("", filename, 1))

    # Retain all extracted invoices so the AI Duplicate Checker Agent can audit duplicates
    return extracted_list


_ACTIVE_EXTRACTIONS = set()
_ACTIVE_EXTRACTIONS_LOCK = threading.Lock()


async def _save_invoices_to_db(
    extracted_invoices: List[ExtractedInvoice],
    original_file_name: str,
    user_id: Optional[int] = None,
) -> List[Invoice]:
    """Persist all extracted invoices to PostgreSQL using a local NullPool engine.

    Eliminates the 'Future attached to a different loop' asyncio error in Celery workers.
    """
    effective_uid = user_id or 1
    engine = create_async_engine(DATABASE_URL, poolclass=NullPool)
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    saved_records: List[Invoice] = []
    try:
        async with session_factory() as session:
            # Idempotency guard: If invoices from this exact uploaded file are already in DB for this user, return them
            existing_query = select(Invoice).where(
                Invoice.reasoning.like(f"%'{original_file_name}'%"),
                Invoice.user_id == effective_uid,
            )
            existing_res = await session.execute(existing_query)
            existing_rows = existing_res.scalars().all()
            if existing_rows:
                logger.warning(
                    "Invoices from '%s' already exist in database for user %s (%d records). Skipping duplicate persistence.",
                    original_file_name,
                    effective_uid,
                    len(existing_rows),
                )
                return existing_rows

            for item in extracted_invoices:
                try:
                    parsed_date = datetime.strptime(item.due_date, "%Y-%m-%d").date()
                except Exception:
                    parsed_date = date.today()

                vendor = item.vendor_name.strip() if item.vendor_name else ""
                if not vendor or vendor.upper() in ("N/A", "NONE", "UNKNOWN"):
                    base_title = os.path.splitext(os.path.basename(original_file_name))[0].replace("_", " ").replace("-", " ").title()
                    # Strip any leading uuid if present
                    if "_" in base_title:
                        parts = base_title.split(" ", 1)
                        if len(parts) > 1 and len(parts[0]) >= 16:
                            base_title = parts[1]
                    vendor = f"{base_title}"

                page_info = f" (Page {item.page_number})" if item.page_number else ""
                inv_num_clean = item.invoice_number.strip() if item.invoice_number else None
                new_invoice = Invoice(
                    user_id=effective_uid,
                    invoice_number=inv_num_clean,
                    vendor_name=vendor,
                    amount=round(float(item.amount), 2),
                    due_date=parsed_date,
                    status=InvoiceStatus.PENDING.value,
                    reasoning=f"Extracted via PyMuPDF + AI Vision{page_info} from '{original_file_name}'.",
                    tax_applied=bool(item.tax_applied),
                )
                session.add(new_invoice)
                await session.flush()

                if item.tax_applied and (item.subtotal is not None or item.tax_amount is not None):
                    sub = round(float(item.subtotal if item.subtotal is not None else (item.amount - (item.tax_amount or 0.0))), 2)
                    tax_amt = round(float(item.tax_amount if item.tax_amount is not None else (item.amount - sub)), 2)
                    rate = round(float(item.tax_rate if item.tax_rate else ((tax_amt / max(1.0, sub)) * 100)), 1)
                    tax_entry = InvoiceTax(
                        invoice_id=new_invoice.id,
                        subtotal=sub,
                        tax_amount=tax_amt,
                        total=round(float(item.amount), 2),
                        tax_type=item.tax_type or "GST",
                        tax_rate=rate,
                    )
                    session.add(tax_entry)

                saved_records.append(new_invoice)

            await session.commit()
            for record in saved_records:
                await session.refresh(record)
            return saved_records
    finally:
        await engine.dispose()


def extract_and_persist_invoice(file_path: str, user_id: Optional[int] = None) -> Dict[str, Any]:
    """Coordinates multi-page AI invoice extraction, database commit, and temp file cleanup.

    Returns itemized extraction outcomes for all pages.
    """
    with _ACTIVE_EXTRACTIONS_LOCK:
        if file_path in _ACTIVE_EXTRACTIONS:
            logger.warning("File '%s' is already currently extracting. Skipping duplicate run.", file_path)
            return {"message": "Extraction already in progress", "total_extracted": 0, "invoices": []}
        _ACTIVE_EXTRACTIONS.add(file_path)

    original_filename = os.path.basename(file_path)
    logger.info("Starting multi-page AI invoice extraction on: %s for user %s", original_filename, user_id)

    try:
        # 1. Extract all invoices across all pages
        invoices_to_save = extract_invoices_from_document(file_path)
        logger.info("Total invoices identified across document: %d", len(invoices_to_save))

        # 2. Persist all invoices to PostgreSQL using local NullPool engine
        # Use a new thread + new event loop to avoid deadlock inside FastAPI's running loop
        _save_result: list = []
        _save_exc: list = []

        def _run_save() -> None:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                records = loop.run_until_complete(
                    _save_invoices_to_db(invoices_to_save, original_filename, user_id=user_id)
                )
                _save_result.append(records)
            except Exception as e:
                _save_exc.append(e)
            finally:
                loop.close()

        save_thread = threading.Thread(target=_run_save, daemon=True)
        save_thread.start()
        save_thread.join(timeout=120)

        if _save_exc:
            raise _save_exc[0]
        saved_records = _save_result[0] if _save_result else []
        logger.info("Successfully committed %d invoice(s) to PostgreSQL.", len(saved_records))

        itemized_results = [
            {
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "user_id": inv.user_id,
                "vendor_name": inv.vendor_name,
                "amount": inv.amount,
                "due_date": str(inv.due_date),
                "status": inv.status,
                "reasoning": inv.reasoning,
            }
            for inv in saved_records
        ]

        primary = saved_records[0] if saved_records else None

        return {
            "total_extracted": len(saved_records),
            "invoices": itemized_results,
            # Single-invoice convenience fields for backward compatibility
            "invoice_id": primary.id if primary else None,
            "vendor_name": primary.vendor_name if primary else None,
            "amount": primary.amount if primary else None,
            "due_date": str(primary.due_date) if primary else None,
            "status": primary.status if primary else "pending",
            "message": f"Successfully extracted and registered {len(saved_records)} invoice(s) to database.",
        }
    finally:
        with _ACTIVE_EXTRACTIONS_LOCK:
            _ACTIVE_EXTRACTIONS.discard(file_path)

        # 3. Clean up the ephemeral temp file
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
                logger.info("Cleaned up temporary invoice file: %s", file_path)
            except OSError as err:
                logger.warning("Could not remove temp file %s: %s", file_path, err)
