"""AutoCFO File Merge & Consolidation Engine.

Allows combining 2 or more files (CSV, PDF, TXT/TSV) containing invoices or bank transactions
into a single, clean, standardized CSV ready for direct upload or database ingestion.
"""

import csv
from datetime import date, datetime
import io
import logging
import os
import re
from typing import Any, Dict, List, Optional, Tuple

try:
    import pymupdf as fitz
except ImportError:
    import fitz

from backend.documents.file_extractor import clean_amount_value, _detect_csv_delimiter, is_date_pattern

logger = logging.getLogger("autocfo.merger")


def normalize_header(header: str) -> str:
    """Normalize column header for fuzzy keyword matching."""
    return re.sub(r"[^\w]", "", header.lower().strip())


def find_column_by_keywords(headers: List[str], keywords: List[str]) -> Optional[str]:
    """Find the first column header that matches any of the given keywords."""
    norm_headers = {normalize_header(h): h for h in headers}
    
    # 1. Exact match against normalized header
    for kw in keywords:
        norm_kw = normalize_header(kw)
        if norm_kw in norm_headers:
            return norm_headers[norm_kw]
            
    # 2. Substring match
    for kw in keywords:
        norm_kw = normalize_header(kw)
        for nh, orig in norm_headers.items():
            if norm_kw in nh:
                return orig
                
    return None


def parse_date_to_iso(date_str: str) -> str:
    """Attempt to parse date strings in various formats and return strictly YYYY-MM-DD."""
    if not date_str:
        return date.today().isoformat()
        
    cleaned = str(date_str).strip()
    
    # Common format patterns
    formats = [
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%m/%d/%Y",
        "%d/%m/%Y",
        "%Y/%m/%d",
        "%d-%b-%Y",
        "%d-%B-%Y",
        "%b %d, %Y",
        "%B %d, %Y",
        "%d %b %Y",
        "%d %B %Y",
        "%Y.%m.%d",
        "%d.%m.%Y",
    ]
    
    for fmt in formats:
        try:
            dt = datetime.strptime(cleaned, fmt)
            return dt.date().isoformat()
        except Exception:
            continue
            
    # Regex fallback for YYYY-MM-DD
    match = re.search(r"\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b", cleaned)
    if match:
        try:
            y, m, d = int(match.group(1)), int(match.group(2)), int(match.group(3))
            return date(y, m, d).isoformat()
        except Exception:
            pass
            
    # Regex fallback for DD-MM-YYYY
    match_dmy = re.search(r"\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b", cleaned)
    if match_dmy:
        try:
            d, m, y = int(match_dmy.group(1)), int(match_dmy.group(2)), int(match_dmy.group(3))
            if m <= 12 and d <= 31:
                return date(y, m, d).isoformat()
        except Exception:
            pass
            
    return date.today().isoformat()


def parse_invoice_csv(content_bytes: bytes, filename: str) -> List[Dict[str, Any]]:
    """Parse an invoice CSV file with flexible column headers into standardized invoice rows."""
    text_content = content_bytes.decode("utf-8", errors="replace")
    first_chunk = text_content[:4096]
    delim = _detect_csv_delimiter(first_chunk)
    
    f = io.StringIO(text_content)
    reader = csv.DictReader(f, delimiter=delim)
    
    if not reader.fieldnames:
        return []
        
    fieldnames = list(reader.fieldnames)
    
    # Map headers to canonical fields
    vendor_col = find_column_by_keywords(fieldnames, ["vendor", "supplier", "merchant", "party", "biller", "payee", "company", "name"])
    amount_col = find_column_by_keywords(fieldnames, ["totalamount", "amount", "total", "amt", "balance", "cost", "price", "net", "gross", "sum"])
    date_col = find_column_by_keywords(fieldnames, ["duedate", "invoicedate", "billdate", "txndate", "date", "due"])
    inv_num_col = find_column_by_keywords(fieldnames, ["invoicenumber", "invnumber", "invno", "invoiceno", "invid", "number", "ref", "reference", "billno"])
    desc_col = find_column_by_keywords(fieldnames, ["description", "desc", "memo", "notes", "item", "details", "service", "particulars"])
    
    results: List[Dict[str, Any]] = []
    
    for row in reader:
        # Extract vendor
        raw_vendor = (row.get(vendor_col) or "").strip() if vendor_col else ""
        if not raw_vendor:
            # Check other columns if vendor wasn't found
            for col, val in row.items():
                if val and col != amount_col and col != date_col and len(val) >= 3 and not is_date_pattern(val):
                    raw_vendor = val.strip()
                    break
        if not raw_vendor:
            raw_vendor = "Vendor"
            
        # Extract amount
        raw_amt = row.get(amount_col) if amount_col else "0"
        clean_amt = clean_amount_value(raw_amt)
        if clean_amt <= 0.0:
            # Check other values in row for valid amount
            for col, val in row.items():
                if col != date_col and col != vendor_col:
                    parsed_amt = clean_amount_value(val)
                    if parsed_amt > 0.0:
                        clean_amt = parsed_amt
                        break
                        
        # Extract date
        raw_date = (row.get(date_col) or "").strip() if date_col else ""
        iso_date = parse_date_to_iso(raw_date)
        
        # Extract invoice number
        raw_inv_num = (row.get(inv_num_col) or "").strip() if inv_num_col else ""
        
        # Extract description
        raw_desc = (row.get(desc_col) or "").strip() if desc_col else ""
        
        results.append({
            "vendor_name": raw_vendor,
            "amount": clean_amt,
            "due_date": iso_date,
            "invoice_number": raw_inv_num,
            "description": raw_desc,
            "source_file": filename,
        })
        
    return results


def parse_bank_ledger_csv(content_bytes: bytes, filename: str) -> List[Dict[str, Any]]:
    """Parse a bank statement/ledger CSV file with flexible column headers into standardized transaction rows."""
    text_content = content_bytes.decode("utf-8", errors="replace")
    first_chunk = text_content[:4096]
    delim = _detect_csv_delimiter(first_chunk)
    
    f = io.StringIO(text_content)
    reader = csv.DictReader(f, delimiter=delim)
    
    if not reader.fieldnames:
        return []
        
    fieldnames = list(reader.fieldnames)
    
    # Map headers to canonical fields
    date_col = find_column_by_keywords(fieldnames, ["date", "txndate", "transactiondate", "posteddate", "bookingdate", "valuedate"])
    amount_col = find_column_by_keywords(fieldnames, ["received", "credit", "deposit", "amount", "amt", "inflow", "value", "txnamount", "receivedamount"])
    desc_col = find_column_by_keywords(fieldnames, ["description", "desc", "memo", "narrative", "particulars", "details", "counterparty", "payee", "remark", "notes"])
    ref_col = find_column_by_keywords(fieldnames, ["reference", "ref", "txnid", "transactionid", "chq", "check", "cheque", "utr", "id"])
    
    results: List[Dict[str, Any]] = []
    
    for row in reader:
        # Extract date
        raw_date = (row.get(date_col) or "").strip() if date_col else ""
        iso_date = parse_date_to_iso(raw_date)
        
        # Extract amount
        raw_amt = row.get(amount_col) if amount_col else "0"
        clean_amt = clean_amount_value(raw_amt)
        if clean_amt <= 0.0:
            for col, val in row.items():
                if col != date_col and col != desc_col:
                    parsed_amt = clean_amount_value(val)
                    if parsed_amt > 0.0:
                        clean_amt = parsed_amt
                        break
                        
        # Extract description
        raw_desc = (row.get(desc_col) or "").strip() if desc_col else ""
        if not raw_desc:
            # Fallback to any text column
            for col, val in row.items():
                if val and col != amount_col and col != date_col and len(val) >= 3:
                    raw_desc = val.strip()
                    break
        if not raw_desc:
            raw_desc = "Bank Transaction"
            
        # Extract reference
        raw_ref = (row.get(ref_col) or "").strip() if ref_col else ""
        
        results.append({
            "transaction_date": iso_date,
            "received_amount": clean_amt,
            "description": raw_desc,
            "reference_id": raw_ref,
            "source_file": filename,
        })
        
    return results


def parse_pdf_document(content_bytes: bytes, filename: str, merge_type: str) -> List[Dict[str, Any]]:
    """Parse text and tabular lines from a PDF document to extract invoice or transaction rows."""
    results: List[Dict[str, Any]] = []
    try:
        doc = fitz.open(stream=content_bytes, filetype="pdf")
    except Exception as e:
        logger.error("Failed to open PDF %s: %s", filename, e)
        return []
        
    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text("text")
        lines = [l.strip() for l in text.split("\n") if l.strip()]
        
        if merge_type == "invoices":
            # Search for invoice patterns: Vendor, Amount, Date
            vendor = filename.replace(".pdf", "").replace("_", " ").title()
            amount = 0.0
            due_date = date.today().isoformat()
            inv_number = ""
            
            for line in lines:
                # Find amount
                if not amount:
                    amt_match = re.search(r"(?:total|amount|due|balance)[\s:]*[$€£₹]?\s*([0-9,]+\.\d{2})", line, re.IGNORECASE)
                    if amt_match:
                        amount = clean_amount_value(amt_match.group(1))
                        
                # Find invoice number
                if not inv_number:
                    num_match = re.search(r"(?:inv(?:oice)?[\s\-_#]*[a-z0-9\-_]+)", line, re.IGNORECASE)
                    if num_match:
                        inv_number = num_match.group(0).upper()
                        
                # Find date
                date_match = re.search(r"\b(\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4})\b", line)
                if date_match:
                    due_date = parse_date_to_iso(date_match.group(1))
                    
            if amount > 0.0:
                results.append({
                    "vendor_name": vendor,
                    "amount": amount,
                    "due_date": due_date,
                    "invoice_number": inv_number or f"INV-P{page_num + 1}",
                    "description": f"Extracted from {filename} page {page_num + 1}",
                    "source_file": filename,
                })
        else:
            # Bank ledger: Extract lines with dates and monetary amounts
            for line in lines:
                date_match = re.search(r"\b(\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4})\b", line)
                amt_match = re.search(r"[$€£₹]?\s*([0-9,]+\.\d{2})", line)
                if date_match and amt_match:
                    parsed_amt = clean_amount_value(amt_match.group(1))
                    if parsed_amt > 0.0:
                        txn_date = parse_date_to_iso(date_match.group(1))
                        # Description is line stripped of date and amount
                        memo = line.replace(date_match.group(0), "").replace(amt_match.group(0), "").strip()
                        if not memo:
                            memo = f"Transaction from {filename}"
                        results.append({
                            "transaction_date": txn_date,
                            "received_amount": parsed_amt,
                            "description": memo,
                            "reference_id": f"REF-P{page_num + 1}",
                            "source_file": filename,
                        })
                        
    doc.close()
    return results


def consolidate_files(
    files_data: List[Tuple[str, bytes]],
    merge_type: str = "invoices",
) -> Dict[str, Any]:
    """Consolidate multiple uploaded files into a unified dataset and clean CSV.

    Args:
        files_data: List of (filename, file_bytes)
        merge_type: 'invoices' or 'bank_ledger'
        
    Returns:
        Summary dict containing parsed rows, files summary, statistics, and single CSV content.
    """
    if len(files_data) < 1:
        raise ValueError("At least one file is required to merge.")
        
    all_rows: List[Dict[str, Any]] = []
    files_summary: List[Dict[str, Any]] = []
    
    for filename, content in files_data:
        ext = os.path.splitext(filename)[1].lower()
        rows: List[Dict[str, Any]] = []
        
        if ext in (".csv", ".txt", ".tsv"):
            if merge_type == "invoices":
                rows = parse_invoice_csv(content, filename)
            else:
                rows = parse_bank_ledger_csv(content, filename)
        elif ext == ".pdf":
            rows = parse_pdf_document(content, filename, merge_type)
        else:
            # Attempt CSV parsing by default
            if merge_type == "invoices":
                rows = parse_invoice_csv(content, filename)
            else:
                rows = parse_bank_ledger_csv(content, filename)
                
        file_amt = sum(float(r.get("amount", r.get("received_amount", 0))) for r in rows)
        
        files_summary.append({
            "filename": filename,
            "row_count": len(rows),
            "file_size": len(content),
            "amount_sum": round(file_amt, 2),
        })
        
        all_rows.extend(rows)
        
    # Generate single consolidated CSV string
    output_io = io.StringIO()
    # Write UTF-8 BOM so Excel opens it seamlessly without character glitches
    output_io.write("\ufeff")
    
    if merge_type == "invoices":
        headers = ["Vendor Name", "Amount", "Due Date", "Invoice Number", "Description", "Source File"]
        writer = csv.writer(output_io, lineterminator="\n")
        writer.writerow(headers)
        for r in all_rows:
            writer.writerow([
                r.get("vendor_name", ""),
                f"{float(r.get('amount', 0)):.2f}",
                r.get("due_date", ""),
                r.get("invoice_number", ""),
                r.get("description", ""),
                r.get("source_file", ""),
            ])
    else:
        headers = ["Transaction Date", "Received Amount", "Description", "Reference ID", "Source File"]
        writer = csv.writer(output_io, lineterminator="\n")
        writer.writerow(headers)
        for r in all_rows:
            writer.writerow([
                r.get("transaction_date", ""),
                f"{float(r.get('received_amount', 0)):.2f}",
                r.get("description", ""),
                r.get("reference_id", ""),
                r.get("source_file", ""),
            ])
            
    csv_string = output_io.getvalue()
    total_amount = sum(float(r.get("amount", r.get("received_amount", 0))) for r in all_rows)
    
    return {
        "status": "success",
        "merge_type": merge_type,
        "total_files": len(files_data),
        "total_rows": len(all_rows),
        "total_amount": round(total_amount, 2),
        "files_summary": files_summary,
        "rows": all_rows,
        "csv_content": csv_string,
    }
