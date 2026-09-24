"""AI Search Agent for AutoCFO (Find Invoice & Financial Intelligence).

Answers natural language questions about invoices, payment amounts, approval status,
discrepancies/exceptions ('fire invoices'), and bank ledger matching.
Supports queries in English, Hindi, and Hinglish.
"""

from datetime import date, datetime
import json
import logging
import os
import re
from typing import Any, Dict, List, Optional, Tuple

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import BankLedger, Invoice, InvoiceStatus

load_dotenv()
logger = logging.getLogger("autocfo.ai_search_agent")


def get_search_llm() -> Optional[ChatOpenAI]:
    """Get Fireworks AI LLM instance if configured, else None for fallback synthesis."""
    api_key = os.getenv("FIREWORKS_API_KEY")
    if not api_key or api_key.strip() in ("", "your_fireworks_api_key_here"):
        openai_key = os.getenv("OPENAI_API_KEY", "")
        if openai_key and openai_key.startswith("fw_"):
            api_key = openai_key
        else:
            return None

    model_name = os.getenv("FIREWORKS_MODEL", "accounts/fireworks/models/minimax-m3").strip()
    try:
        return ChatOpenAI(
            api_key=api_key.strip(),
            base_url="https://api.fireworks.ai/inference/v1",
            model=model_name,
            temperature=0.1,
            timeout=30,
            max_retries=1,
        )
    except Exception as e:
        logger.warning("Could not initialize ChatOpenAI: %s", e)
        return None


def detect_language(query: str) -> str:
    """Detect if query is primarily Hindi/Hinglish or English."""
    hinglish_markers = [
        "kitni", "kitna", "hai", "kya", "sabhi", "nahi", "ya", "aur", "aurr",
        "ka", "ki", "ke", "bhi", "dikhao", "batao", "mujhe", "paisa", "paise",
        "rupaye", "mile", "mila", "bache", "bachi", "huye", "hua", "raha",
    ]
    query_lower = query.lower()
    score = sum(1 for marker in hinglish_markers if re.search(rf"\b{marker}\b", query_lower))
    return "hinglish" if score >= 1 else "english"


def extract_dates_from_text(text: str) -> List[str]:
    """Extract dates in formats YYYY-MM-DD, DD-MM-YYYY, or textual months from text."""
    found_dates: List[str] = []

    # Format 1: YYYY-MM-DD
    matches = re.findall(r"\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b", text)
    for y, m, d in matches:
        try:
            found_dates.append(f"{int(y):04d}-{int(m):02d}-{int(d):02d}")
        except Exception:
            pass

    # Format 2: DD-MM-YYYY
    matches_dmy = re.findall(r"\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b", text)
    for d, m, y in matches_dmy:
        try:
            found_dates.append(f"{int(y):04d}-{int(m):02d}-{int(d):02d}")
        except Exception:
            pass

    # Format 3: Textual months e.g. "15 September 2026" or "Sep 15, 2026"
    month_names = {
        "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
        "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6, "jul": 7, "july": 7,
        "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
        "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
    }
    month_pattern = r"\b(\d{1,2})\s+(" + "|".join(month_names.keys()) + r")\s*(\d{4})?\b"
    for match in re.finditer(month_pattern, text.lower()):
        d_val = int(match.group(1))
        m_val = month_names.get(match.group(2), 9)
        y_val = int(match.group(3)) if match.group(3) else datetime.now().year
        try:
            found_dates.append(f"{y_val:04d}-{m_val:02d}-{d_val:02d}")
        except Exception:
            pass

    return list(dict.fromkeys(found_dates))


def extract_amount_from_text(text: str, extracted_dates: Optional[List[str]] = None) -> Optional[float]:
    """Extract numeric monetary amount if explicitly present in text, safely ignoring dates and years."""
    cleaned = text
    if extracted_dates:
        for d in extracted_dates:
            cleaned = cleaned.replace(d, " ")
    # Strip date patterns YYYY-MM-DD, DD-MM-YYYY, YYYY/MM/DD
    cleaned = re.sub(r"\b\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}\b", " ", cleaned)
    # Strip standalone 4-digit years (e.g. 2024, 2025, 2026, 2027)
    cleaned = re.sub(r"\b(202[0-9]|201[0-9])\b", " ", cleaned)

    # 1. Match with explicit currency symbol: $1,250.50, ₹500, etc.
    match_curr = re.search(r"([$€£₹])\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)", cleaned)
    if match_curr:
        raw_val = match_curr.group(2).replace(",", "")
        try:
            val = float(raw_val)
            if val > 0:
                return val
        except Exception:
            pass

    # 2. Match with keyword prefix: amount of 500, total of 1000
    match_word = re.search(r"(?:amount(?:\s+of)?|amt|total(?:\s+of)?)\s*[$€£₹]?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)", cleaned, re.IGNORECASE)
    if match_word:
        raw_val = match_word.group(1).replace(",", "")
        try:
            val = float(raw_val)
            if val > 0:
                return val
        except Exception:
            pass

    # 3. Match with currency word suffix: 500 dollars, 1000 usd
    match_suffix = re.search(r"(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:dollars?|rs|rupees?|usd)\b", cleaned, re.IGNORECASE)
    if match_suffix:
        raw_val = match_suffix.group(1).replace(",", "")
        try:
            val = float(raw_val)
            if val > 0:
                return val
        except Exception:
            pass

    # 4. Match decimal number like 1250.50
    match_dec = re.search(r"\b(\d{1,7}\.\d{2})\b", cleaned)
    if match_dec:
        try:
            val = float(match_dec.group(1))
            if val > 0:
                return val
        except Exception:
            pass

    return None



async def identify_vendor_from_query(db: AsyncSession, query: str, user_id: Optional[int] = None) -> Optional[str]:
    """Find known vendor from database matching words in user query."""
    v_stmt = select(Invoice.vendor_name).distinct()
    if user_id is not None:
        v_stmt = v_stmt.where(Invoice.user_id == user_id)
    result = await db.execute(v_stmt)
    vendors = [r[0] for r in result.all() if r[0]]

    query_lower = query.lower()

    # 1. Exact match in query
    for v in vendors:
        if v.lower() in query_lower:
            return v

    # 2. Token match (vendor word parts, e.g. "Acme" in "Acme Supplies")
    best_vendor = None
    max_overlap = 0
    clean_query_words = set(re.findall(r"\b\w{3,}\b", query_lower))

    # Exclude common stopwords
    stop_words = {
        "invoice", "payment", "kitni", "kitna", "sabhi", "approved", "fire",
        "nahi", "date", "vendor", "vendro", "status", "check", "ledger",
    }
    candidate_words = clean_query_words - stop_words

    for v in vendors:
        v_tokens = set(re.findall(r"\b\w{3,}\b", v.lower()))
        overlap = len(candidate_words & v_tokens)
        if overlap > max_overlap:
            max_overlap = overlap
            best_vendor = v

    if max_overlap > 0:
        return best_vendor

    # 3. Fallback: extract capitalized words from original query
    words = re.findall(r"\b[A-Z][a-zA-Z0-9_\-]+\b", query)
    potential = [w for w in words if w.lower() not in stop_words]
    if potential:
        return " ".join(potential)

    return None


def extract_identifiers_from_text(query: str) -> Dict[str, Any]:
    """Extract transaction IDs, reference IDs, and invoice IDs from user query."""
    q = query.strip()
    result: Dict[str, Any] = {
        "transaction_id": None,
        "reference_id": None,
        "invoice_number": None,
        "is_id_query": False,
    }

    # 1. Bare number (e.g. "11", "#11", "0011")
    bare_num_match = re.fullmatch(r"#?(\d+)", q)
    if bare_num_match:
        val = int(bare_num_match.group(1))
        result["transaction_id"] = val
        result["invoice_number"] = str(val)
        result["is_id_query"] = True
        return result

    # 2. Explicit transaction keywords e.g. "transaction 11", "txn #11", "txn-11", "ledger 11", "deposit 11"
    txn_match = re.search(
        r"\b(?:txn|transaction|trans|ledger|deposit|bank\s*txn)[\s\-_]*(?:#|id\s*:?|num\s*:?|no\s*:?)?[\s\-_]*(\d+)\b",
        q,
        re.IGNORECASE,
    )
    if txn_match:
        val = int(txn_match.group(1))
        result["transaction_id"] = val
        if result["invoice_number"] is None:
            result["invoice_number"] = str(val)
        result["is_id_query"] = True

    # 3. Explicit TXN-xxxx or REF-xxxx format
    txn_ref_match = re.search(r"\b((?:TXN|REF)-([a-zA-Z0-9_\-]+))\b", q, re.IGNORECASE)
    if txn_ref_match:
        result["reference_id"] = txn_ref_match.group(1)
        suffix = txn_ref_match.group(2)
        if suffix.isdigit() and result["transaction_id"] is None:
            result["transaction_id"] = int(suffix)
            if result["invoice_number"] is None:
                result["invoice_number"] = str(int(suffix))
        result["is_id_query"] = True

    # 4. Explicit invoice pattern e.g. "invoice 11", "inv #11", "INV-2026-0011"
    inv_match = re.search(
        r"\b(?:inv|invoice)[\s\-_]*(?:#|id\s*:?|num\s*:?|no\s*:?)?[\s\-_]*([a-zA-Z0-9_\-]+)\b",
        q,
        re.IGNORECASE,
    )
    if inv_match:
        result["invoice_number"] = inv_match.group(1)
        digits_only = re.sub(r"\D", "", inv_match.group(1))
        if digits_only and result["transaction_id"] is None:
            result["transaction_id"] = int(digits_only)
        result["is_id_query"] = True

    # 5. Standalone #11 pattern
    hash_match = re.search(r"#(\d+)\b", q)
    if hash_match and result["transaction_id"] is None:
        val = int(hash_match.group(1))
        result["transaction_id"] = val
        if result["invoice_number"] is None:
            result["invoice_number"] = str(val)
        result["is_id_query"] = True

    return result


async def execute_search_query(
    db: AsyncSession,
    vendor_name: Optional[str] = None,
    target_date: Optional[str] = None,
    amount: Optional[float] = None,
    status_filter: Optional[str] = None,
    transaction_id: Optional[int] = None,
    reference_id: Optional[str] = None,
    invoice_number: Optional[str] = None,
    clean_query: Optional[str] = None,
    user_id: Optional[int] = None,
) -> Tuple[List[Invoice], List[BankLedger]]:
    """Execute bidirectional dynamic SQL search across invoices and bank ledger."""
    d_obj = None
    if target_date:
        try:
            d_obj = datetime.strptime(target_date, "%Y-%m-%d").date()
        except Exception as e:
            logger.warning("Could not filter by date %s: %s", target_date, e)

    # -------------------------------------------------------------
    # 1. Search BankLedger
    # -------------------------------------------------------------
    ledger_records: List[BankLedger] = []
    ldg_conditions = []

    if transaction_id is not None:
        ldg_conditions.append(BankLedger.id == transaction_id)
        ldg_conditions.append(BankLedger.reference_id.ilike(f"%{transaction_id}%"))
        ldg_conditions.append(BankLedger.description.ilike(f"%{transaction_id}%"))
        ldg_conditions.append(BankLedger.matched_invoice_id == transaction_id)

    if reference_id:
        ldg_conditions.append(BankLedger.reference_id.ilike(f"%{reference_id.strip()}%"))

    if vendor_name:
        ldg_conditions.append(BankLedger.description.ilike(f"%{vendor_name.strip()}%"))

    if target_date and d_obj:
        ldg_conditions.append(BankLedger.transaction_date == d_obj)

    if amount is not None and amount > 0 and transaction_id is None:
        ldg_conditions.append(func.abs(BankLedger.received_amount - amount) <= 1.0)

    # Keyword search across ledger descriptions if text query provided
    if clean_query and transaction_id is None and not reference_id:
        stop_words = {
            "invoice", "payment", "kitni", "kitna", "sabhi", "approved", "fire",
            "nahi", "check", "ledger", "status", "hai", "kya", "detail", "details",
        }
        tokens = [t for t in re.findall(r"\b\w{3,}\b", clean_query.lower()) if t not in stop_words]
        for token in tokens[:3]:
            ldg_conditions.append(BankLedger.description.ilike(f"%{token}%"))
            ldg_conditions.append(BankLedger.reference_id.ilike(f"%{token}%"))

    if ldg_conditions:
        ldg_stmt = select(BankLedger).where(or_(*ldg_conditions))
        if user_id is not None:
            ldg_stmt = ldg_stmt.where(BankLedger.user_id == user_id)
        if transaction_id is not None:
            # Prioritize exact ID match first
            ldg_stmt = ldg_stmt.order_by(
                (BankLedger.id == transaction_id).desc(),
                BankLedger.transaction_date.desc(),
                BankLedger.id.desc(),
            )
        else:
            ldg_stmt = ldg_stmt.order_by(BankLedger.transaction_date.desc(), BankLedger.id.desc())
        ldg_stmt = ldg_stmt.limit(100)
        ldg_res = await db.execute(ldg_stmt)
        ledger_records = list(ldg_res.scalars().all())

    # -------------------------------------------------------------
    # 2. Search Invoices
    # -------------------------------------------------------------
    inv_conditions = []

    if invoice_number:
        inv_conditions.append(Invoice.invoice_number.ilike(f"%{invoice_number.strip()}%"))
        if invoice_number.isdigit():
            inv_conditions.append(Invoice.id == int(invoice_number))

    if vendor_name:
        inv_conditions.append(Invoice.vendor_name.ilike(f"%{vendor_name.strip()}%"))

    if target_date and d_obj:
        inv_conditions.append(
            or_(
                Invoice.due_date == d_obj,
                func.date(Invoice.created_at) == d_obj,
            )
        )

    if amount is not None and amount > 0 and transaction_id is None:
        inv_conditions.append(
            or_(
                Invoice.amount == amount,
                func.abs(Invoice.amount - amount) <= 1.0,
            )
        )

    if status_filter and status_filter.strip().lower() in ("paid", "pending", "exception_human_review", "rejected"):
        inv_conditions.append(Invoice.status == status_filter.strip().lower())

    # Also link invoices connected to the matched bank transactions
    if ledger_records:
        linked_inv_ids = [l.matched_invoice_id for l in ledger_records if l.matched_invoice_id]
        if linked_inv_ids:
            inv_conditions.append(Invoice.id.in_(linked_inv_ids))
        ldg_ids = [l.id for l in ledger_records]
        if ldg_ids:
            inv_conditions.append(Invoice.matched_ledger_id.in_(ldg_ids))

    invoices: List[Invoice] = []
    if inv_conditions:
        inv_stmt = select(Invoice).where(or_(*inv_conditions))
        if user_id is not None:
            inv_stmt = inv_stmt.where(Invoice.user_id == user_id)
        inv_stmt = inv_stmt.order_by(Invoice.due_date.desc(), Invoice.id.desc()).limit(100)
        inv_res = await db.execute(inv_stmt)
        invoices = list(inv_res.scalars().all())

    # -------------------------------------------------------------
    # 3. Ensure Bidirectional Completeness:
    # If invoices were found, ensure their matched bank ledger transactions are in ledger_records
    # -------------------------------------------------------------
    inv_matched_ldg_ids = [inv.matched_ledger_id for inv in invoices if inv.matched_ledger_id]
    existing_ledger_ids = {l.id for l in ledger_records}
    missing_ledger_ids = [lid for lid in inv_matched_ldg_ids if lid not in existing_ledger_ids]
    if missing_ledger_ids:
        missing_ldg_stmt = select(BankLedger).where(BankLedger.id.in_(missing_ledger_ids))
        if user_id is not None:
            missing_ldg_stmt = missing_ldg_stmt.where(BankLedger.user_id == user_id)
        missing_ldg_res = await db.execute(missing_ldg_stmt)
        ledger_records.extend(missing_ldg_res.scalars().all())

    # Deduplicate ledger_records preserving order
    seen_ldg_ids = set()
    deduped_ledgers = []
    for ldg in ledger_records:
        if ldg.id not in seen_ldg_ids:
            seen_ldg_ids.add(ldg.id)
            deduped_ledgers.append(ldg)

    # Deduplicate invoices preserving order
    seen_inv_ids = set()
    deduped_invoices = []
    for inv in invoices:
        if inv.id not in seen_inv_ids:
            seen_inv_ids.add(inv.id)
            deduped_invoices.append(inv)

    return deduped_invoices, deduped_ledgers


def build_deterministic_ai_response(
    query: str,
    vendor_name: Optional[str],
    target_date: Optional[str],
    invoices: List[Invoice],
    ledger_records: List[BankLedger],
    transaction_id: Optional[int] = None,
    reference_id: Optional[str] = None,
    lang: str = "hinglish",
) -> str:
    """Construct an articulate, detailed financial explanation directly answering all user queries."""
    total_count = len(invoices)
    total_amt = sum(float(inv.amount) for inv in invoices)
    paid_invoices = [i for i in invoices if i.status == InvoiceStatus.PAID.value]
    pending_invoices = [i for i in invoices if i.status == InvoiceStatus.PENDING.value]
    exception_invoices = [i for i in invoices if i.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value]
    rejected_invoices = [i for i in invoices if i.status == InvoiceStatus.REJECTED.value]

    paid_amt = sum(float(i.amount) for i in paid_invoices)
    pending_amt = sum(float(i.amount) for i in pending_invoices)
    exception_amt = sum(float(i.amount) for i in exception_invoices)

    all_approved = total_count > 0 and len(paid_invoices) == total_count
    has_fire_invoice = len(exception_invoices) > 0 or len(rejected_invoices) > 0

    vendor_disp = vendor_name or (invoices[0].vendor_name if invoices else None)
    date_disp = f" ({target_date})" if target_date else ""

    # Map of invoices for quick lookup
    inv_map = {inv.id: inv for inv in invoices}

    # Identify primary target transaction if queried
    target_txn = None
    if transaction_id is not None and ledger_records:
        target_txn = next((l for l in ledger_records if l.id == transaction_id), None)
        if not target_txn:
            target_txn = next((l for l in ledger_records if l.matched_invoice_id == transaction_id), None)
        if not target_txn:
            target_txn = next((l for l in ledger_records if l.reference_id and str(transaction_id) in l.reference_id), None)
        if not target_txn:
            target_txn = ledger_records[0]
    elif reference_id and ledger_records:
        target_txn = next((l for l in ledger_records if l.reference_id and reference_id.lower() in l.reference_id.lower()), ledger_records[0])
    elif ledger_records and total_count == 0:
        target_txn = ledger_records[0]

    matched_inv_for_target = None
    if target_txn:
        if target_txn.matched_invoice_id:
            matched_inv_for_target = inv_map.get(target_txn.matched_invoice_id)
        if not matched_inv_for_target:
            matched_inv_for_target = next((i for i in invoices if i.matched_ledger_id == target_txn.id), None)

    if lang == "hinglish":
        lines = []

        # -------------------------------------------------------------
        # A. Targeted Transaction Highlight
        # -------------------------------------------------------------
        if target_txn:
            lines.append(f"🏦 **Bank Ledger Transaction #{target_txn.id} Detail:**")
            ref_str = target_txn.reference_id or f"TXN-{target_txn.id}"
            lines.append(f"- **Transaction Reference:** `{ref_str}`")
            lines.append(f"- **Transaction Date:** `{target_txn.transaction_date}`")
            lines.append(f"- **Received Amount:** **${target_txn.received_amount:,.2f}**")
            lines.append(f"- **Description / Narrative:** *{target_txn.description}*")
            if matched_inv_for_target:
                lines.append(
                    f"- **Reconciliation Status:** ✅ **Reconciled / Matched to Invoice #{matched_inv_for_target.id}** "
                    f"({matched_inv_for_target.vendor_name}, **${matched_inv_for_target.amount:,.2f}**, Status: **{matched_inv_for_target.status.upper()}**)"
                )
            elif target_txn.is_matched:
                lines.append(f"- **Reconciliation Status:** ✅ **Reconciled (Matched in Ledger)**")
            else:
                lines.append(f"- **Reconciliation Status:** 🟡 **Available Match (Unreconciled Bank Deposit)**")

            if total_count > 0 and not matched_inv_for_target:
                lines.append(f"\n📄 **Related Invoices in Search:** Kul {total_count} matching invoice(s) mile:")
                for inv in invoices[:3]:
                    lines.append(f"  - **Invoice #{inv.id}** ({inv.vendor_name}, ${inv.amount:,.2f}) — Status: **{inv.status.upper()}**")

            return "\n".join(lines)

        elif transaction_id is not None and not ledger_records and total_count == 0:
            lines.append(f"❌ **Bank Ledger:** Transaction ID **#{transaction_id}** database me **nahi mila**.")
            lines.append("\n💡 **CFO Suggestion:** Kripya transaction number dobara check karein ya Ledger page par statement upload karein.")
            return "\n".join(lines)

        # -------------------------------------------------------------
        # B. General Invoices & Payment Search
        # -------------------------------------------------------------
        if total_count == 0 and not ledger_records:
            vendor_label = vendor_disp or "specified query"
            lines.append(
                f"❌ **Invoice Existence:** **{vendor_label}** ke liye{date_disp} koi bhi matching invoice ya bank transaction **nahi mili**."
            )
            lines.append(
                "\n💡 **CFO Suggestion:** Kripya vendor ka naam, invoice number, ya transaction ID check karein."
            )
            return "\n".join(lines)

        vendor_label = vendor_disp or "database records"
        lines.append(
            f"📄 **Invoice Records:** Haan, **{vendor_label}** ke liye kul **{total_count} invoice(s)** mili hain{date_disp}."
        )

        lines.append(
            f"\n💰 **Payment Kitni Hai:**"
            f"\n- **Kul Payment (Total Due):** **${total_amt:,.2f}**"
            f"\n- **Approved & Paid Amount:** **${paid_amt:,.2f}** ({len(paid_invoices)} invoice(s))"
        )
        if pending_amt > 0:
            lines.append(f"- **Pending Amount (Unpaid):** **${pending_amt:,.2f}** ({len(pending_invoices)} invoice(s))")
        if exception_amt > 0:
            lines.append(f"- **Exception / Hold Amount:** **${exception_amt:,.2f}** ({len(exception_invoices)} invoice(s))")

        if all_approved:
            lines.append(
                f"\n🟢 **Approval Status:** **Haan, sabhi {total_count} invoices fully approved aur paid hain!** "
                f"Bank ledger transactions se 100% reconcile ho chuki hain."
            )
        else:
            lines.append(
                f"\n⚠️ **Approval Status:** **Nahi, sabhi approved nahi hain.**"
                f"\n- **Approved & Paid:** {len(paid_invoices)} invoice(s)"
                f"\n- **Pending Approval:** {len(pending_invoices)} invoice(s)"
            )
            if len(exception_invoices) > 0:
                lines.append(f"- **Action Required (Human Review):** {len(exception_invoices)} invoice(s)")

        if has_fire_invoice:
            lines.append(
                f"\n🚨 **Fire / Discrepancy Invoices (Alert):** **Haan, {len(exception_invoices) + len(rejected_invoices)} invoice(s) me discrepancy payi gayi hai!**"
            )
            for ex in exception_invoices[:3]:
                reason = ex.reasoning or ex.resolution_notes or "Discrepancy flagged during reconciliation."
                lines.append(f"  - **Invoice #{ex.id}** (${ex.amount:,.2f}): *{reason}*")
        else:
            lines.append(
                "\n✅ **Fire / Discrepancy Invoices:** **Koi bhi fire/exception invoice nahi hai.** "
                "Koi discrepancy ya payment dispute flag nahi hua hai."
            )

        if ledger_records:
            lines.append(
                f"\n🏦 **Associated Bank Ledger Transactions ({len(ledger_records)}):**"
            )
            for ldg in ledger_records[:3]:
                status_tag = "Matched" if ldg.is_matched else "Unmatched"
                lines.append(
                    f"  - **Txn #{ldg.id}** on `{ldg.transaction_date}`: **${ldg.received_amount:,.2f}** ({status_tag}) — *{ldg.description}*"
                )

        return "\n".join(lines)

    else:
        # Professional English Synthesis
        lines = []

        # -------------------------------------------------------------
        # A. Targeted Transaction Highlight
        # -------------------------------------------------------------
        if target_txn:
            lines.append(f"🏦 **Bank Ledger Transaction #{target_txn.id} Intelligence:**")
            ref_str = target_txn.reference_id or f"TXN-{target_txn.id}"
            lines.append(f"- **Reference ID:** `{ref_str}`")
            lines.append(f"- **Transaction Date:** `{target_txn.transaction_date}`")
            lines.append(f"- **Settled Amount:** **${target_txn.received_amount:,.2f}**")
            lines.append(f"- **Description / Narrative:** *{target_txn.description}*")
            if matched_inv_for_target:
                lines.append(
                    f"- **Reconciliation Status:** ✅ **Reconciled with Invoice #{matched_inv_for_target.id}** "
                    f"({matched_inv_for_target.vendor_name}, **${matched_inv_for_target.amount:,.2f}**, Status: **{matched_inv_for_target.status.upper()}**)"
                )
            elif target_txn.is_matched:
                lines.append(f"- **Reconciliation Status:** ✅ **Reconciled (Matched in Ledger)**")
            else:
                lines.append(f"- **Reconciliation Status:** 🟡 **Available for Matching (Unallocated credit)**")

            if total_count > 0 and not matched_inv_for_target:
                lines.append(f"\n📄 **Associated Invoices ({total_count}):**")
                for inv in invoices[:3]:
                    lines.append(f"  - **Invoice #{inv.id}** ({inv.vendor_name}, ${inv.amount:,.2f}) — Status: **{inv.status.upper()}**")

            return "\n".join(lines)

        elif transaction_id is not None and not ledger_records and total_count == 0:
            lines.append(f"❌ **Bank Ledger:** Transaction ID **#{transaction_id}** was not found in the bank ledger records.")
            lines.append("\n💡 **CFO Recommendation:** Please check the transaction ID or upload bank statements in the Ledger section.")
            return "\n".join(lines)

        # -------------------------------------------------------------
        # B. General Invoices & Payment Search
        # -------------------------------------------------------------
        if total_count == 0 and not ledger_records:
            vendor_label = vendor_disp or "the requested criteria"
            lines.append(
                f"❌ **Invoice Records:** No matching invoices or bank transactions found for **{vendor_label}**{date_disp}."
            )
            lines.append(
                "\n💡 **CFO Recommendation:** Please verify the vendor spelling, invoice number, or upload the invoice document on the Invoices page."
            )
            return "\n".join(lines)

        vendor_label = vendor_disp or "database records"
        lines.append(
            f"📄 **Invoice Records:** Found **{total_count} invoice(s)** for **{vendor_label}**{date_disp}."
        )

        lines.append(
            f"\n💰 **Payment Breakdown:**"
            f"\n- **Total Invoiced Amount:** **${total_amt:,.2f}**"
            f"\n- **Approved & Paid:** **${paid_amt:,.2f}** ({len(paid_invoices)} invoice(s))"
        )
        if pending_amt > 0:
            lines.append(f"- **Pending (Awaiting Payment):** **${pending_amt:,.2f}** ({len(pending_invoices)} invoice(s))")
        if exception_amt > 0:
            lines.append(f"- **Under Exception Review:** **${exception_amt:,.2f}** ({len(exception_invoices)} invoice(s))")

        if all_approved:
            lines.append(
                f"\n🟢 **Approval Status:** **All {total_count} invoices are fully approved and reconciled with bank ledger records.**"
            )
        else:
            lines.append(
                f"\n⚠️ **Approval Status:** **Not all invoices are approved.** "
                f"({len(paid_invoices)} approved/paid, {len(pending_invoices)} pending, {len(exception_invoices)} exception reviews)."
            )

        if has_fire_invoice:
            lines.append(
                f"\n🚨 **Flagged Discrepancies ('Fire Invoices'):** Found **{len(exception_invoices) + len(rejected_invoices)}** flagged invoice(s) requiring intervention."
            )
            for ex in exception_invoices[:3]:
                lines.append(f"  - **Invoice #{ex.id}** (${ex.amount:,.2f}): {ex.reasoning or 'Held for human review'}")
        else:
            lines.append(
                "\n✅ **Discrepancy Check:** **No fire / disputed invoices detected.** All records comply with standard reconciliation criteria."
            )

        if ledger_records:
            lines.append(f"\n🏦 **Associated Bank Ledger Transactions ({len(ledger_records)}):**")
            for ldg in ledger_records[:3]:
                status_tag = "Matched" if ldg.is_matched else "Unmatched"
                lines.append(f"  - **Txn #{ldg.id}** ({ldg.transaction_date}): **${ldg.received_amount:,.2f}** ({status_tag}) — {ldg.description}")

        return "\n".join(lines)


async def generate_ai_search_response(
    query: str,
    vendor_name: Optional[str],
    target_date: Optional[str],
    invoices: List[Invoice],
    ledger_records: List[BankLedger],
    transaction_id: Optional[int] = None,
    reference_id: Optional[str] = None,
    lang: str = "hinglish",
) -> str:
    """Synthesize response using Fireworks AI if available, with deterministic fallback."""
    llm = get_search_llm()
    if not llm:
        return build_deterministic_ai_response(
            query=query,
            vendor_name=vendor_name,
            target_date=target_date,
            invoices=invoices,
            ledger_records=ledger_records,
            transaction_id=transaction_id,
            reference_id=reference_id,
            lang=lang,
        )

    # Format structured context for LLM
    inv_data = [
        {
            "id": i.id,
            "vendor": i.vendor_name,
            "amount": float(i.amount),
            "due_date": str(i.due_date),
            "status": i.status,
            "reasoning": i.reasoning,
            "matched_ledger_id": i.matched_ledger_id,
        }
        for i in invoices[:10]
    ]

    ldg_data = [
        {
            "id": l.id,
            "reference_id": l.reference_id,
            "date": str(l.transaction_date),
            "received_amount": float(l.received_amount),
            "description": l.description,
            "is_matched": l.is_matched,
            "matched_invoice_id": l.matched_invoice_id,
        }
        for l in ledger_records[:10]
    ]

    total_amount = sum(float(i.amount) for i in invoices)
    paid_count = sum(1 for i in invoices if i.status == "paid")
    pending_count = sum(1 for i in invoices if i.status == "pending")
    exception_count = sum(1 for i in invoices if i.status == "exception_human_review")
    all_approved = len(invoices) > 0 and paid_count == len(invoices)

    system_prompt = (
        "You are SynaptiFi's intelligent AI Search Agent for financial queries.\n"
        "Your role is to clearly answer queries regarding invoices, bank ledger transactions, payment amounts, approval statuses, "
        "and flagged/exception ('fire') invoices.\n"
        "Crucial Instructions:\n"
        "1. If a bank ledger transaction ID (e.g. Transaction #11) is searched, prominently present its date, amount, description, "
        "and whether it is reconciled to a vendor invoice.\n"
        "2. Directly answer: (a) If invoices exist ('invoice hai ya nahi'), (b) Total payment amount ('payment kitni hai'), "
        "(c) Approval status ('kya sabhi approved hai ya nahi'), and (d) Any fire/exception invoices ('fire invoice hai ya nahi').\n"
        "3. If the user query is in Hindi/Hinglish, reply in articulate Hinglish with financial formatting ($ amounts in bold).\n"
        "4. If in English, reply in professional CFO English.\n"
        "5. Use bullet points and emojis (✅, 💰, 🟢, ⚠️, 🚨, 🏦) for readability."
    )

    user_prompt = (
        f"User Query: '{query}'\n\n"
        f"Context from Database:\n"
        f"- Searched Transaction ID: {transaction_id or 'None'}\n"
        f"- Target Vendor Extracted: {vendor_name or 'All'}\n"
        f"- Target Date Extracted: {target_date or 'Any'}\n"
        f"- Total Invoices Found: {len(invoices)}\n"
        f"- Total Invoiced Amount: ${total_amount:,.2f}\n"
        f"- Approved/Paid Count: {paid_count}\n"
        f"- Pending Count: {pending_count}\n"
        f"- Exceptions Count: {exception_count}\n"
        f"- All Approved: {all_approved}\n"
        f"- Total Bank Ledger Records Found: {len(ledger_records)}\n"
        f"- Invoices Detail: {json.dumps(inv_data, indent=2)}\n"
        f"- Bank Ledger Detail: {json.dumps(ldg_data, indent=2)}\n\n"
        "Please provide the complete, authoritative response to the user's questions."
    )

    try:
        response = await llm.ainvoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ])
        content = response.content.strip()
        if len(content) > 50:
            return content
    except Exception as exc:
        logger.warning("LLM synthesis failed, falling back to deterministic response: %s", exc)

    return build_deterministic_ai_response(
        query=query,
        vendor_name=vendor_name,
        target_date=target_date,
        invoices=invoices,
        ledger_records=ledger_records,
        transaction_id=transaction_id,
        reference_id=reference_id,
        lang=lang,
    )


def generate_suggested_followups(
    vendor_name: Optional[str],
    invoices: List[Invoice],
    ledger_records: Optional[List[BankLedger]] = None,
    transaction_id: Optional[int] = None,
    lang: str = "hinglish",
) -> List[str]:
    """Generate smart contextual follow-up query suggestions."""
    v_name = vendor_name or (invoices[0].vendor_name if invoices else None)
    has_pending = any(i.status == "pending" for i in invoices)
    has_exception = any(i.status == "exception_human_review" for i in invoices)

    if lang == "hinglish":
        suggestions = []
        if transaction_id:
            suggestions.append(f"Transaction #{transaction_id} ki matching invoice ki details dikhao")
            suggestions.append("Kya ye transaction fully reconcile ho gaya hai?")
        if v_name:
            if has_pending:
                suggestions.append(f"{v_name} ki pending invoices ki due date kya hai?")
            if has_exception:
                suggestions.append(f"{v_name} ki exception invoice ko approve kaise karein?")
            suggestions.append(f"{v_name} ke matching bank ledger transactions dikhao")
        suggestions.append("Kya koi aur vendor ki payment pending hai?")
        suggestions.append("Sabhi unallocated bank ledger deposits dikhao")
        return suggestions[:4]
    else:
        suggestions = []
        if transaction_id:
            suggestions.append(f"Show invoice matching Transaction #{transaction_id}")
            suggestions.append("Is this transaction fully reconciled?")
        if v_name:
            if has_pending:
                suggestions.append(f"When are the pending invoices for {v_name} due?")
            if has_exception:
                suggestions.append(f"What caused the exception review for {v_name}?")
            suggestions.append(f"Show bank transactions associated with {v_name}")
        suggestions.append("Which vendors currently have unapproved invoices?")
        suggestions.append("Show all unallocated bank deposits")
        return suggestions[:4]


async def run_ai_search_agent(
    db: AsyncSession,
    query: str,
    filters: Optional[Dict[str, Any]] = None,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Autonomous entrypoint for AI Search Agent."""
    clean_query = query.strip()
    lang = detect_language(clean_query)

    # 1. Extract identifiers (transaction ID, reference ID, invoice number)
    ident_info = extract_identifiers_from_text(clean_query)
    transaction_id = (filters.get("transaction_id") if filters else None) or ident_info["transaction_id"]
    reference_id = (filters.get("reference_id") if filters else None) or ident_info["reference_id"]
    invoice_number = (filters.get("invoice_number") if filters else None) or ident_info["invoice_number"]

    # 2. Extract vendor entities
    vendor_name = filters.get("vendor_name") if filters else None
    if not vendor_name:
        vendor_name = await identify_vendor_from_query(db, clean_query, user_id=user_id)

    dates = extract_dates_from_text(clean_query)
    target_date = (filters.get("target_date") if filters else None) or (dates[0] if dates else None)

    amount = filters.get("amount") if filters else None
    if amount is None and not ident_info["is_id_query"]:
        amount = extract_amount_from_text(clean_query, extracted_dates=dates)

    status_filter = filters.get("status") if filters else None
    if not status_filter:
        q_lower = clean_query.lower()
        if "only approved" in q_lower or "only paid" in q_lower or "paid invoices" in q_lower or "approved invoices" in q_lower:
            status_filter = "paid"
        elif "pending invoices" in q_lower or "only pending" in q_lower:
            status_filter = "pending"
        elif "exception invoices" in q_lower or "fire invoices" in q_lower:
            status_filter = "exception_human_review"
        else:
            status_filter = None

    # 3. Execute bidirectional dynamic search
    invoices, ledger_records = await execute_search_query(
        db=db,
        vendor_name=vendor_name,
        target_date=target_date,
        amount=amount,
        status_filter=status_filter,
        transaction_id=transaction_id,
        reference_id=reference_id,
        invoice_number=invoice_number,
        clean_query=clean_query,
        user_id=user_id,
    )

    # 4. Compute Metrics Summary
    total_invoices = len(invoices)
    total_amount = sum(float(i.amount) for i in invoices)
    paid_amount = sum(float(i.amount) for i in invoices if i.status == InvoiceStatus.PAID.value)
    pending_amount = sum(float(i.amount) for i in invoices if i.status == InvoiceStatus.PENDING.value)
    exception_amount = sum(float(i.amount) for i in invoices if i.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value)
    rejected_amount = sum(float(i.amount) for i in invoices if i.status == InvoiceStatus.REJECTED.value)

    approved_count = sum(1 for i in invoices if i.status == InvoiceStatus.PAID.value)
    pending_count = sum(1 for i in invoices if i.status == InvoiceStatus.PENDING.value)
    exception_count = sum(1 for i in invoices if i.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value)
    rejected_count = sum(1 for i in invoices if i.status == InvoiceStatus.REJECTED.value)

    all_approved = total_invoices > 0 and approved_count == total_invoices
    has_exceptions_or_flags = exception_count > 0 or rejected_count > 0

    total_transactions = len(ledger_records)
    matched_transactions_count = sum(1 for l in ledger_records if l.is_matched)
    unmatched_transactions_count = sum(1 for l in ledger_records if not l.is_matched)
    total_transaction_amount = round(sum(float(l.received_amount) for l in ledger_records), 2)

    # 5. Synthesize AI Explanation
    ai_answer = await generate_ai_search_response(
        query=clean_query,
        vendor_name=vendor_name,
        target_date=target_date,
        invoices=invoices,
        ledger_records=ledger_records,
        transaction_id=transaction_id,
        reference_id=reference_id,
        lang=lang,
    )

    # 6. Determine high-level intent
    q_low = clean_query.lower()
    if transaction_id or reference_id or "transaction" in q_low or "txn" in q_low or "ledger" in q_low:
        intent = "transaction_inquiry"
    elif "payment" in q_low or "kitni" in q_low or "amount" in q_low:
        intent = "amount_inquiry"
    elif "approved" in q_low or "status" in q_low:
        intent = "approval_status"
    elif "fire" in q_low or "exception" in q_low:
        intent = "discrepancy_check"
    else:
        intent = "invoice_existence" if total_invoices > 0 else "general_search"

    # 7. Format output
    summary = {
        "total_invoices": total_invoices,
        "total_amount": round(total_amount, 2),
        "paid_amount": round(paid_amount, 2),
        "pending_amount": round(pending_amount, 2),
        "exception_amount": round(exception_amount, 2),
        "rejected_amount": round(rejected_amount, 2),
        "all_approved": all_approved,
        "approved_count": approved_count,
        "pending_count": pending_count,
        "exception_count": exception_count,
        "rejected_count": rejected_count,
        "has_matching_invoice": total_invoices > 0,
        "has_exceptions_or_flags": has_exceptions_or_flags,
        "total_transactions": total_transactions,
        "matched_transactions_count": matched_transactions_count,
        "unmatched_transactions_count": unmatched_transactions_count,
        "total_transaction_amount": total_transaction_amount,
        "has_matching_transaction": total_transactions > 0,
        "searched_transaction_id": transaction_id,
    }

    serialized_invoices = [
        {
            "id": inv.id,
            "invoice_number": getattr(inv, "invoice_number", None),
            "user_id": getattr(inv, "user_id", None),
            "vendor_name": inv.vendor_name,
            "amount": round(float(inv.amount), 2),
            "due_date": inv.due_date.isoformat() if inv.due_date else "",
            "status": inv.status,
            "vendor_email": inv.vendor_email,
            "matched_ledger_id": inv.matched_ledger_id,
            "reasoning": inv.reasoning,
            "resolution_notes": inv.resolution_notes,
            "created_at": inv.created_at.strftime("%Y-%m-%d %H:%M:%S") if inv.created_at else "",
        }
        for inv in invoices
    ]

    inv_map = {inv.id: inv for inv in invoices}
    missing_inv_ids = [l.matched_invoice_id for l in ledger_records if l.matched_invoice_id and l.matched_invoice_id not in inv_map]
    if missing_inv_ids:
        missing_inv_stmt = select(Invoice).where(Invoice.id.in_(missing_inv_ids))
        if user_id is not None:
            missing_inv_stmt = missing_inv_stmt.where(Invoice.user_id == user_id)
        missing_inv_res = await db.execute(missing_inv_stmt)
        for mi in missing_inv_res.scalars().all():
            inv_map[mi.id] = mi

    serialized_transactions = []
    for ldg in ledger_records:
        matched_inv = inv_map.get(ldg.matched_invoice_id) if ldg.matched_invoice_id else None
        if not matched_inv and ldg.id:
            matched_inv = next((inv for inv in invoices if inv.matched_ledger_id == ldg.id), None)
            if not matched_inv:
                matched_inv = next((inv for inv in inv_map.values() if inv.matched_ledger_id == ldg.id), None)

        serialized_transactions.append({
            "id": ldg.id,
            "reference_id": getattr(ldg, "reference_id", None) or f"TXN-{ldg.id}",
            "user_id": getattr(ldg, "user_id", None),
            "transaction_date": ldg.transaction_date.isoformat() if ldg.transaction_date else "",
            "received_amount": round(float(ldg.received_amount), 2),
            "description": ldg.description,
            "is_matched": bool(ldg.is_matched or (matched_inv is not None)),
            "matched_invoice_id": ldg.matched_invoice_id or (matched_inv.id if matched_inv else None),
            "matched_invoice_vendor": matched_inv.vendor_name if matched_inv else None,
            "matched_invoice_amount": round(float(matched_inv.amount), 2) if matched_inv else None,
            "matched_invoice_status": matched_inv.status if matched_inv else None,
        })

    # Sort matching transactions first when a specific transaction or ID was queried
    if transaction_id is not None:
        pattern = re.compile(rf"(?:^|[-_#\s/])0*{transaction_id}(?:$|[-_\s/])")
        def tx_priority(tx):
            t_id = tx["id"]
            m_id = tx.get("matched_invoice_id")
            ref = str(tx.get("reference_id") or "")
            desc = str(tx.get("description") or "")
            if t_id == transaction_id:
                return 0
            if m_id == transaction_id:
                return 1
            if bool(pattern.search(ref)):
                return 2
            if bool(pattern.search(desc)):
                return 3
            if str(transaction_id) in ref:
                return 4
            return 5
        serialized_transactions.sort(key=tx_priority)

    followups = generate_suggested_followups(
        vendor_name=vendor_name,
        invoices=invoices,
        ledger_records=ledger_records,
        transaction_id=transaction_id,
        lang=lang,
    )

    return {
        "query": clean_query,
        "ai_answer": ai_answer,
        "intent": intent,
        "extracted_entities": {
            "vendor_name": vendor_name,
            "target_date": target_date,
            "amount": amount,
            "status": status_filter,
            "transaction_id": transaction_id,
            "reference_id": reference_id,
            "invoice_number": invoice_number,
            "detected_language": lang,
        },
        "summary": summary,
        "invoices": serialized_invoices,
        "matched_transactions": serialized_transactions,
        "suggested_followups": followups,
    }
