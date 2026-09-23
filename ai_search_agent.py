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


async def execute_search_query(
    db: AsyncSession,
    vendor_name: Optional[str] = None,
    target_date: Optional[str] = None,
    amount: Optional[float] = None,
    status_filter: Optional[str] = None,
    user_id: Optional[int] = None,
) -> Tuple[List[Invoice], List[BankLedger]]:
    """Execute dynamic SQL search across invoices and bank ledger."""
    # Build Invoices query
    inv_stmt = select(Invoice)
    if user_id is not None:
        inv_stmt = inv_stmt.where(Invoice.user_id == user_id)

    if vendor_name:
        # Match vendor name with ILIKE
        inv_stmt = inv_stmt.where(Invoice.vendor_name.ilike(f"%{vendor_name.strip()}%"))

    if target_date:
        try:
            d_obj = datetime.strptime(target_date, "%Y-%m-%d").date()
            # Match due_date or created_at date
            inv_stmt = inv_stmt.where(
                or_(
                    Invoice.due_date == d_obj,
                    func.date(Invoice.created_at) == d_obj,
                )
            )
        except Exception as e:
            logger.warning("Could not filter by date %s: %s", target_date, e)

    if amount is not None and amount > 0:
        inv_stmt = inv_stmt.where(
            or_(
                Invoice.amount == amount,
                func.abs(Invoice.amount - amount) <= 1.0,
            )
        )

    if status_filter and status_filter.strip().lower() in ("paid", "pending", "exception_human_review", "rejected"):
        inv_stmt = inv_stmt.where(Invoice.status == status_filter.strip().lower())

    inv_stmt = inv_stmt.order_by(Invoice.due_date.desc(), Invoice.id.desc()).limit(100)
    inv_res = await db.execute(inv_stmt)
    invoices = inv_res.scalars().all()

    # Build BankLedger search (linked to invoices, or matching vendor/amount)
    matched_ledger_ids = [inv.matched_ledger_id for inv in invoices if inv.matched_ledger_id]

    ledger_records: List[BankLedger] = []
    if matched_ledger_ids:
        ldg_stmt = select(BankLedger).where(BankLedger.id.in_(matched_ledger_ids))
        if user_id is not None:
            ldg_stmt = ldg_stmt.where(BankLedger.user_id == user_id)
        ldg_res = await db.execute(ldg_stmt)
        ledger_records.extend(ldg_res.scalars().all())

    # If vendor is specified, also find unmatched transactions mentioning this vendor
    if vendor_name:
        ldg_vendor_stmt = (
            select(BankLedger)
            .where(BankLedger.description.ilike(f"%{vendor_name.strip()}%"))
        )
        if user_id is not None:
            ldg_vendor_stmt = ldg_vendor_stmt.where(BankLedger.user_id == user_id)
        ldg_vendor_stmt = ldg_vendor_stmt.limit(10)
        ldg_v_res = await db.execute(ldg_vendor_stmt)
        existing_ids = {r.id for r in ledger_records}
        for ldg in ldg_v_res.scalars().all():
            if ldg.id not in existing_ids:
                ledger_records.append(ldg)

    return list(invoices), ledger_records


def build_deterministic_ai_response(
    query: str,
    vendor_name: Optional[str],
    target_date: Optional[str],
    invoices: List[Invoice],
    ledger_records: List[BankLedger],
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

    vendor_disp = vendor_name or (invoices[0].vendor_name if invoices else "specified vendor")
    date_disp = f" ({target_date})" if target_date else ""

    if lang == "hinglish":
        lines = []

        # 1. Invoice Existence ("invoice hai ya nahi")
        if total_count == 0:
            lines.append(
                f"❌ **Invoice Existence:** **{vendor_disp}** ke liye{date_disp} koi bhi matching invoice database me **nahi mili**."
            )
            lines.append(
                "\n💡 **CFO Suggestion:** Kripya vendor ka naam ya date check karein, ya Invoices page par nayi invoice upload karein."
            )
            return "\n".join(lines)

        lines.append(
            f"📄 **Invoice Mili Ya Nahi:** Haan, **{vendor_disp}** ke liye kul **{total_count} invoice(s)** mili hain{date_disp}."
        )

        # 2. Payment Amount ("payment kitni hai")
        lines.append(
            f"\n💰 **Payment Kitni Hai:**"
            f"\n- **Kul Payment (Total Due):** **${total_amt:,.2f}**"
            f"\n- **Approved & Paid Amount:** **${paid_amt:,.2f}** ({len(paid_invoices)} invoice(s))"
        )
        if pending_amt > 0:
            lines.append(f"- **Pending Amount (Unpaid):** **${pending_amt:,.2f}** ({len(pending_invoices)} invoice(s))")
        if exception_amt > 0:
            lines.append(f"- **Exception / Hold Amount:** **${exception_amt:,.2f}** ({len(exception_invoices)} invoice(s))")

        # 3. Approval Status ("kya sabhi approved hai ya nahi")
        if all_approved:
            lines.append(
                f"\n🟢 **Approval Status:** **Haan, sabhi {total_count} invoices fully approved aur paid hain!** "
                f"Bank ledger transactions se 100% reconcile ho chuki hain."
            )
        else:
            unapproved_count = len(pending_invoices) + len(exception_invoices) + len(rejected_invoices)
            lines.append(
                f"\n⚠️ **Approval Status:** **Nahi, sabhi approved nahi hain.**"
                f"\n- **Approved & Paid:** {len(paid_invoices)} invoice(s)"
                f"\n- **Pending Approval:** {len(pending_invoices)} invoice(s)"
            )
            if len(exception_invoices) > 0:
                lines.append(f"- **Action Required (Human Review):** {len(exception_invoices)} invoice(s)")

        # 4. Fire Invoice / Exception check ("fire invoice hai ya nahi")
        if has_fire_invoice:
            lines.append(
                f"\n🚨 **Fire / Discrepancy Invoices (Alert):** **Haan, {len(exception_invoices) + len(rejected_invoices)} invoice(s) me issue/discrepancy payi gayi hai!**"
            )
            for ex in exception_invoices:
                reason = ex.reasoning or ex.resolution_notes or "Discrepancy flagged during reconciliation."
                lines.append(f"  - **Invoice #{ex.id}** (${ex.amount:,.2f}): *{reason}*")
            for rj in rejected_invoices:
                lines.append(f"  - **Invoice #{rj.id}** (${rj.amount:,.2f}): **Rejected** by reviewer.")
        else:
            lines.append(
                "\n✅ **Fire / Discrepancy Invoices:** **Koi bhi fire/exception invoice nahi hai.** "
                "Koi discrepancy ya payment dispute flag nahi hua hai."
            )

        # 5. Bank Ledger Matching Info
        if ledger_records:
            lines.append(
                f"\n🏦 **Bank Ledger Records:** {len(ledger_records)} matching bank ledger transaction(s) mile hain:"
            )
            for ldg in ledger_records[:3]:
                status_tag = "Matched" if ldg.is_matched else "Unmatched"
                lines.append(
                    f"  - **Txn #{ldg.id}** on `{ldg.transaction_date}`: **${ldg.received_amount:,.2f}** ({status_tag}) — *{ldg.description}*"
                )
        else:
            lines.append(
                "\nℹ️ **Bank Ledger:** Is invoice ke matching koi bank ledger transaction abhi link nahi hua hai."
            )

        return "\n".join(lines)

    else:
        # Professional English Synthesis
        lines = []
        if total_count == 0:
            lines.append(
                f"❌ **Invoice Existence:** No matching invoices found for **{vendor_disp}**{date_disp}."
            )
            lines.append(
                "\n💡 **CFO Recommendation:** Please verify the vendor spelling, date format, or upload the invoice document on the Invoices page."
            )
            return "\n".join(lines)

        lines.append(
            f"📄 **Invoice Records:** Found **{total_count} invoice(s)** for **{vendor_disp}**{date_disp}."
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
                f"\n🟢 **Approval Status:** **All {total_count} invoices are fully approved and reconciled with bank payments.**"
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
            for ex in exception_invoices:
                lines.append(f"  - **Invoice #{ex.id}** (${ex.amount:,.2f}): {ex.reasoning or 'Held for human review'}")
        else:
            lines.append(
                "\n✅ **Discrepancy Check:** **No fire / disputed invoices detected.** All records comply with standard reconciliation criteria."
            )

        if ledger_records:
            lines.append(f"\n🏦 **Associated Bank Ledger Transactions ({len(ledger_records)}):**")
            for ldg in ledger_records[:3]:
                lines.append(f"  - **Txn #{ldg.id}** ({ldg.transaction_date}): **${ldg.received_amount:,.2f}** — {ldg.description}")

        return "\n".join(lines)


async def generate_ai_search_response(
    query: str,
    vendor_name: Optional[str],
    target_date: Optional[str],
    invoices: List[Invoice],
    ledger_records: List[BankLedger],
    lang: str = "hinglish",
) -> str:
    """Synthesize response using Fireworks AI if available, with deterministic fallback."""
    llm = get_search_llm()
    if not llm:
        return build_deterministic_ai_response(query, vendor_name, target_date, invoices, ledger_records, lang)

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
        for i in invoices
    ]

    ldg_data = [
        {
            "id": l.id,
            "date": str(l.transaction_date),
            "received_amount": float(l.received_amount),
            "description": l.description,
            "is_matched": l.is_matched,
        }
        for l in ledger_records
    ]

    total_amount = sum(float(i.amount) for i in invoices)
    paid_count = sum(1 for i in invoices if i.status == "paid")
    pending_count = sum(1 for i in invoices if i.status == "pending")
    exception_count = sum(1 for i in invoices if i.status == "exception_human_review")
    all_approved = len(invoices) > 0 and paid_count == len(invoices)

    system_prompt = (
        "You are SynaptiFi's intelligent AI Search Agent for financial queries.\n"
        "Your role is to clearly answer queries regarding invoices, payment amounts, approval statuses, "
        "and flagged/exception ('fire') invoices.\n"
        "Crucial Instructions:\n"
        "1. Directly answer: (a) If invoices exist ('invoice hai ya nahi'), (b) Total payment amount ('payment kitni hai'), "
        "(c) Approval status ('kya sabhi approved hai ya nahi'), and (d) Any fire/exception invoices ('fire invoice hai ya nahi').\n"
        "2. If the user query is in Hindi/Hinglish, reply in articulate Hinglish with financial formatting ($ amounts in bold).\n"
        "3. If in English, reply in professional CFO English.\n"
        "4. Use bullet points and emojis (✅, 💰, 🟢, ⚠️, 🚨) for readability."
    )

    user_prompt = (
        f"User Query: '{query}'\n\n"
        f"Context from Database:\n"
        f"- Target Vendor Extracted: {vendor_name or 'All'}\n"
        f"- Target Date Extracted: {target_date or 'Any'}\n"
        f"- Total Invoices Found: {len(invoices)}\n"
        f"- Total Amount: ${total_amount:,.2f}\n"
        f"- Approved/Paid: {paid_count}\n"
        f"- Pending: {pending_count}\n"
        f"- Exceptions: {exception_count}\n"
        f"- All Approved: {all_approved}\n"
        f"- Invoices Detail: {json.dumps(inv_data, indent=2)}\n"
        f"- Linked Bank Ledger: {json.dumps(ldg_data, indent=2)}\n\n"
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

    return build_deterministic_ai_response(query, vendor_name, target_date, invoices, ledger_records, lang)


def generate_suggested_followups(
    vendor_name: Optional[str],
    invoices: List[Invoice],
    lang: str = "hinglish",
) -> List[str]:
    """Generate smart contextual follow-up query suggestions."""
    v_name = vendor_name or (invoices[0].vendor_name if invoices else "vendor")
    has_pending = any(i.status == "pending" for i in invoices)
    has_exception = any(i.status == "exception_human_review" for i in invoices)

    if lang == "hinglish":
        suggestions = []
        if has_pending:
            suggestions.append(f"{v_name} ki pending invoices ki due date kya hai?")
        if has_exception:
            suggestions.append(f"{v_name} ki exception invoice ko approve kaise karein?")
        suggestions.append(f"{v_name} ke matching bank ledger transactions dikhao")
        suggestions.append("Kya koi aur vendor ki payment pending hai?")
        return suggestions[:4]
    else:
        suggestions = []
        if has_pending:
            suggestions.append(f"When are the pending invoices for {v_name} due?")
        if has_exception:
            suggestions.append(f"What caused the exception review for {v_name}?")
        suggestions.append(f"Show bank transactions associated with {v_name}")
        suggestions.append("Which vendors currently have unapproved invoices?")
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

    # 1. Extract entities
    vendor_name = filters.get("vendor_name") if filters else None
    if not vendor_name:
        vendor_name = await identify_vendor_from_query(db, clean_query, user_id=user_id)

    dates = extract_dates_from_text(clean_query)
    target_date = (filters.get("target_date") if filters else None) or (dates[0] if dates else None)

    amount = filters.get("amount") if filters else None
    if amount is None:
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

    # 2. Execute dynamic search
    invoices, ledger_records = await execute_search_query(
        db=db,
        vendor_name=vendor_name,
        target_date=target_date,
        amount=amount,
        status_filter=status_filter,
        user_id=user_id,
    )

    # 3. Compute Metrics Summary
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

    # 4. Synthesize AI Explanation
    ai_answer = await generate_ai_search_response(
        query=clean_query,
        vendor_name=vendor_name,
        target_date=target_date,
        invoices=invoices,
        ledger_records=ledger_records,
        lang=lang,
    )

    # 5. Determine high-level intent
    q_low = clean_query.lower()
    if "payment" in q_low or "kitni" in q_low or "amount" in q_low:
        intent = "amount_inquiry"
    elif "approved" in q_low or "status" in q_low:
        intent = "approval_status"
    elif "fire" in q_low or "exception" in q_low:
        intent = "discrepancy_check"
    else:
        intent = "invoice_existence"

    # 6. Format output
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

    serialized_transactions = [
        {
            "id": ldg.id,
            "reference_id": getattr(ldg, "reference_id", None),
            "user_id": getattr(ldg, "user_id", None),
            "transaction_date": ldg.transaction_date.isoformat() if ldg.transaction_date else "",
            "received_amount": round(float(ldg.received_amount), 2),
            "description": ldg.description,
            "is_matched": ldg.is_matched,
            "matched_invoice_id": ldg.matched_invoice_id,
        }
        for ldg in ledger_records
    ]

    followups = generate_suggested_followups(vendor_name, invoices, lang)

    return {
        "query": clean_query,
        "ai_answer": ai_answer,
        "intent": intent,
        "extracted_entities": {
            "vendor_name": vendor_name,
            "target_date": target_date,
            "amount": amount,
            "status": status_filter,
            "detected_language": lang,
        },
        "summary": summary,
        "invoices": serialized_invoices,
        "matched_transactions": serialized_transactions,
        "suggested_followups": followups,
    }
