"""Autonomous LangGraph ReAct AI Agent for SynaptiFi Invoice Reconciliation.

Architecture:
- Pattern: ReAct (Reasoning + Acting) Agent using LangGraph & ChatOpenAI.
- Provider: AWS Bedrock SDK / Bedrock Mantle.
- Model: openai.gpt-6-luna (OpenAI on Amazon Bedrock).
- Credentials: AWS_KEY from .env.
- Tools:
  1. `get_pending_invoices`: Queries PostgreSQL for all invoices with status='pending'.
  2. `search_ledger`: Searches unmatched BankLedger transactions by vendor keyword and approximate amount.
  3. `update_status`: Updates invoice status ('paid' or 'exception_human_review'), links matched ledger,
     and records the AI's detailed fuzzy-matching reasoning in the database.
- AI Reasoning:
  The LLM performs fuzzy matching across vendor abbreviations (e.g., 'TechCorp' vs 'TC-Inc'),
  wire transfer fee deductions (e.g., $1000 invoice with $980 wire less $20 fee), and flags
  unmatched transactions as exceptions for human review.
"""

import contextvars
import json
import logging
import os
import re
from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Set
from dotenv import load_dotenv
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from langgraph.prebuilt import create_react_agent
from sqlalchemy import func, select

from database import AsyncSessionLocal
from models import BankLedger, Invoice, InvoiceStatus, InvoiceTax
from ai_entity_resolver import is_description_for_vendor_ai, resolve_vendors_with_ai, extract_party_from_description
from shortfall_evaluator import evaluate_shortfall_5_layers, ShortfallEvaluationResult
from payment_terms_service import process_payment_terms_reminders

load_dotenv()

logger = logging.getLogger("autocfo.agent")

# Execution Context Variables for Tenancy, Anti-Duplicate Tracking & User Instructions
_current_agent_user_id: contextvars.ContextVar[Optional[int]] = contextvars.ContextVar("_current_agent_user_id", default=None)
_consumed_ledger_ids: contextvars.ContextVar[Set[int]] = contextvars.ContextVar("_consumed_ledger_ids", default=set())
_current_special_instructions: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar("_current_special_instructions", default=None)
_current_expected_fee_pct: contextvars.ContextVar[Optional[float]] = contextvars.ContextVar("_current_expected_fee_pct", default=None)
_current_max_fee_amount: contextvars.ContextVar[Optional[float]] = contextvars.ContextVar("_current_max_fee_amount", default=None)


# ---------------------------------------------------------------------------
# 1. Multi-Provider LLM Configuration (AWS Bedrock -> Vercel AI SDK -> Fireworks)
# ---------------------------------------------------------------------------
from llm_provider import (
    get_bedrock_client,
    get_bedrock_llm,
    get_vercel_llm,
    get_fireworks_llm,
    get_react_llm,
)



# ---------------------------------------------------------------------------
# 2. ReAct Agent Tools
# ---------------------------------------------------------------------------
@tool
async def get_pending_invoices() -> str:
    """Returns a JSON string containing all pending invoices awaiting reconciliation."""
    uid = _current_agent_user_id.get()
    async with AsyncSessionLocal() as session:
        query = (
            select(Invoice)
            .where(Invoice.status == InvoiceStatus.PENDING.value)
            .order_by(Invoice.id.asc())
        )
        if uid is not None:
            query = query.where(Invoice.user_id == uid)

        res = await session.execute(query)
        invoices = res.scalars().all()

        data = [
            {
                "id": inv.id,
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "amount": round(float(inv.amount), 2),
                "due_date": str(inv.due_date),
            }
            for inv in invoices
        ]
        logger.info("🛠️ [Tool: get_pending_invoices] Retrieved %d pending invoice(s) for user %s.", len(data), uid)
        return json.dumps(data)


@tool
async def search_ledger(vendor_keyword: str = "", approximate_amount: float = 0.0) -> str:
    """Search bank records for unmatched transactions.

    Args:
        vendor_keyword: Substring or acronym to search in transaction description memo.
        approximate_amount: Expected invoice amount. The search looks within +/- $100
                            to detect potential bank wire transfer fees or deductions.
    Returns:
        JSON string of matching unmatched bank transactions.
    """
    uid = _current_agent_user_id.get()
    consumed = _consumed_ledger_ids.get()

    async with AsyncSessionLocal() as session:
        query = (
            select(BankLedger)
            .where(
                BankLedger.is_matched.is_(False),
                BankLedger.matched_invoice_id.is_(None),
            )
            .order_by(BankLedger.id.asc())
        )
        if uid is not None:
            query = query.where(BankLedger.user_id == uid)

        res = await session.execute(query)
        # Strictly exclude any ledger consumed in this session
        all_unmatched = [l for l in res.scalars().all() if l.id not in consumed]

        matched_entries = []
        kw = vendor_keyword.strip().lower() if vendor_keyword else ""
        amt = float(approximate_amount) if approximate_amount else 0.0

        for ledger in all_unmatched:
            desc_lower = ledger.description.lower()
            vendor_match = bool(
                kw and (kw in desc_lower or any(part in desc_lower for part in re.split(r"[\s\-_]+", kw) if len(part) >= 2))
            )
            amt_match = bool(amt > 0 and abs(round(ledger.received_amount, 2) - amt) <= 100.01)

            if vendor_match or amt_match or (not kw and amt == 0.0):
                matched_entries.append({
                    "id": ledger.id,
                    "reference_id": ledger.reference_id,
                    "transaction_date": str(ledger.transaction_date),
                    "received_amount": round(float(ledger.received_amount), 2),
                    "description": ledger.description,
                })

        # If strict filter returned nothing, return top unmatched entries for visibility
        if not matched_entries and all_unmatched:
            matched_entries = [
                {
                    "id": ledger.id,
                    "reference_id": ledger.reference_id,
                    "transaction_date": str(ledger.transaction_date),
                    "received_amount": round(float(ledger.received_amount), 2),
                    "description": ledger.description,
                }
                for ledger in all_unmatched[:10]
            ]

        logger.info(
            "🛠️ [Tool: search_ledger] kw='%s', amt=%.2f, consumed=%s -> returned %d record(s).",
            vendor_keyword,
            approximate_amount,
            consumed,
            len(matched_entries),
        )
        return json.dumps(matched_entries)


def infer_vendor_email(vendor_name: str) -> str:
    """Derives a plausible corporate contact email from vendor name."""
    clean = re.sub(r"[^a-zA-Z0-9]+", "", vendor_name.lower())
    domain = f"{clean}.com" if clean else "vendor.com"
    return f"billing@{domain}"


def clean_email_content(raw: str) -> str:
    """Remove markdown bold asterisks (**), italics (*), headers, and divider lines.

    Produces clean, executive business plain text suitable for direct email transmission.
    """
    if not raw:
        return ""
    text = str(raw)
    # Remove bold markdown **word** or __word__
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"__(.*?)__", r"\1", text)
    # Remove italic markdown *word*
    text = re.sub(r"(?<!\*)\*(?!\*)(.*?)(?<!\*)\*(?!\*)", r"\1", text)
    # Remove markdown headers (# Title, ## Subtitle)
    text = re.sub(r"^#{1,6}\s*", "", text, flags=re.MULTILINE)
    # Remove horizontal rule lines (---, ***, ___)
    text = re.sub(r"^\s*[-*_]{3,}\s*$", "", text, flags=re.MULTILINE)
    # Convert markdown bullet points to clean indented dashes
    text = re.sub(r"^\s*[\*•]\s*", "  - ", text, flags=re.MULTILINE)
    # Remove trailing/leading spaces on lines and multiple consecutive blank lines
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


async def generate_vendor_exception_email(
    vendor_name: str,
    invoice_amount: float,
    received_amount: Optional[float],
    reasoning: str,
    due_date: Optional[str] = None,
    invoice_id: Optional[int] = None,
) -> str:
    """Autonomously draft a polite, professional vendor follow-up email explaining discrepancy.

    Formats output cleanly without markdown bold asterisks or formatting symbols.
    """
    inv_str = f"${invoice_amount:,.2f}"
    rec_str = (
        f"${received_amount:,.2f}"
        if received_amount is not None and received_amount > 0
        else "$0.00 (No matching deposit identified in bank ledger)"
    )
    due_str = due_date or "Immediate"
    inv_tag = f"#{invoice_id}" if invoice_id else ""

    prompt = f"""You are the Autonomous CFO Agent for SynaptiFi. Write a professional, polite, and clean plain-text email to the vendor regarding an invoice payment discrepancy.

Invoice Information:
- Vendor Name: {vendor_name}
- Invoice Reference: {inv_tag}
- Invoiced Amount: {inv_str}
- Received / Recorded Amount: {rec_str}
- Due Date: {due_str}
- Identified Discrepancy Reason: {reasoning}

CRITICAL FORMATTING INSTRUCTIONS:
1. Do NOT use markdown bold asterisks (NEVER use **text** or *text*). Output clean plain text.
2. Do NOT use markdown dividers like --- or ***.
3. Start directly with the Subject Line on line 1:
Subject: Payment Discrepancy Notice - Invoice {inv_tag} [{vendor_name}]
4. Cordially address the Accounts Receivable / Billing Department.
5. Reference the invoiced amount ({inv_str}), the amount identified in our ledger ({rec_str}), and explain the discrepancy reason ({reasoning}).
6. Request remittance advice, updated ledger statement, or payment verification.
7. Conclude with a professional sign-off from 'SynaptiFi Autonomous Finance Team'.
"""

    llm_candidates = [
        ("Fireworks AI", get_fireworks_llm),
    ]
    for provider_name, get_fn in llm_candidates:
        candidate_llm = get_fn()
        if candidate_llm is not None:
            try:
                from langchain_core.messages import HumanMessage, SystemMessage
                response = await candidate_llm.ainvoke([
                    SystemMessage(
                        content=(
                            "You are an enterprise CFO communications assistant specializing in vendor reconciliation emails. "
                            "Always write in clean business plain text. NEVER use markdown asterisks (no **bold** or *italics*)."
                        )
                    ),
                    HumanMessage(content=prompt),
                ])
                email_text = clean_email_content(str(response.content))
                if email_text:
                    return email_text
            except Exception as err:
                logger.warning("LLM email drafting via %s failed: %s. Trying next provider.", provider_name, err)

    # Deterministic high-quality fallback template without markdown asterisks
    return f"""Subject: Payment Discrepancy Notice - Invoice {inv_tag} [{vendor_name}]

Dear {vendor_name} Accounts Receivable Team,

I hope this message finds you well. I am writing on behalf of the SynaptiFi Finance Team regarding Invoice {inv_tag} due on {due_str}.

During our autonomous financial reconciliation process, our system identified an unresolved payment discrepancy:
  - Invoiced Amount: {inv_str}
  - Amount Recorded in Bank Ledger: {rec_str}
  - Discrepancy Details: {reasoning}

To ensure timely reconciliation and maintain accurate accounting records, could you please review this transaction and provide updated remittance advice or an account statement?

If payment has already been initiated under an alternative wire reference or company memo, please let us know so we can update our records accordingly.

Thank you for your prompt assistance.

Sincerely,

SynaptiFi Autonomous Finance Team
accounts@synaptifi.com
"""


@tool
async def update_status(
    invoice_id: int,
    status: str,
    reasoning: str,
    matched_ledger_id: Optional[int] = None,
) -> str:
    """Update the status of an invoice in the database along with the AI reasoning.

    When status is 'paid': Validates against 5-layer shortfall protocol and strictly prevents
    duplicate transaction reuse (every transaction can only be matched ONCE).
    When status is 'exception_human_review': Records detailed reasoning and flags for review.
    """
    clean_status = status.strip().lower()
    if clean_status not in (InvoiceStatus.PAID.value, InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value):
        clean_status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value

    uid = _current_agent_user_id.get()
    consumed = _consumed_ledger_ids.get()
    spec_inst = _current_special_instructions.get()
    fee_pct = _current_expected_fee_pct.get()
    max_fee = _current_max_fee_amount.get()

    async with AsyncSessionLocal() as session:
        invoice = await session.get(Invoice, invoice_id)
        if not invoice:
            return f"Error: Invoice #{invoice_id} not found in database."

        if uid is not None and invoice.user_id is not None and invoice.user_id != uid:
            return f"Error: Invoice #{invoice_id} does not belong to authorized user #{uid}."

        final_reasoning = reasoning.strip()

        if clean_status == InvoiceStatus.PAID.value:
            if not matched_ledger_id:
                return (
                    f"REJECTION ERROR: Cannot update Invoice #{invoice_id} to 'paid' without matched_ledger_id. "
                    "If no distinct unmatched bank deposit exists, update status to 'exception_human_review'."
                )

            # 1. Anti-Duplicate Protection: Check session-consumed ledger IDs
            if matched_ledger_id in consumed:
                return (
                    f"REJECTION ERROR - DUPLICATE MATCH DETECTED: Bank Ledger #{matched_ledger_id} has ALREADY been "
                    f"matched and consumed by another invoice in this run! Transaction reuse is strictly forbidden. "
                    f"A single transaction cannot be applied to multiple invoices. "
                    f"You MUST update Invoice #{invoice_id} to status='exception_human_review' with reasoning: "
                    f"'Duplicate match exception: Bank Ledger #{matched_ledger_id} is already allocated. Missing separate payment transaction.'"
                )

            ledger = await session.get(BankLedger, matched_ledger_id)
            if not ledger:
                return f"Error: Bank Ledger #{matched_ledger_id} not found."

            if uid is not None and ledger.user_id is not None and ledger.user_id != uid:
                return f"Error: Bank Ledger #{matched_ledger_id} does not belong to user #{uid}."

            # 2. Anti-Duplicate Protection: Check database-level is_matched and matched_invoice_id
            if ledger.is_matched and ledger.matched_invoice_id and ledger.matched_invoice_id != invoice.id:
                return (
                    f"REJECTION ERROR - TRANSACTION ALREADY RECONCILED: Bank Ledger #{matched_ledger_id} is ALREADY matched "
                    f"to Invoice #{ledger.matched_invoice_id}! SynaptiFi accounting rules prohibit duplicate matching. "
                    f"You CANNOT match it to Invoice #{invoice_id}. Update Invoice #{invoice_id} to status='exception_human_review'."
                )

            # 3. Anti-Duplicate Protection: Check if any other invoice links to this matched_ledger_id
            conflict_stmt = select(Invoice).where(
                Invoice.matched_ledger_id == matched_ledger_id,
                Invoice.id != invoice.id,
                Invoice.status == InvoiceStatus.PAID.value,
            )
            res_conflict = await session.execute(conflict_stmt)
            conflict_inv = res_conflict.scalar_one_or_none()
            if conflict_inv:
                return (
                    f"REJECTION ERROR: Bank Ledger #{matched_ledger_id} is ALREADY linked to Invoice #{conflict_inv.id} "
                    f"({conflict_inv.invoice_number or conflict_inv.vendor_name}). "
                    f"Duplicate matching is prohibited. Update Invoice #{invoice_id} to status='exception_human_review'."
                )

            # 4. 5-Layer Shortfall Protocol Evaluation
            shortfall_eval = await evaluate_shortfall_5_layers(
                session=session,
                invoice=invoice,
                candidate_ledger=ledger,
                user_id=uid,
                custom_fee_pct=fee_pct,
                custom_max_fee_amount=max_fee,
                special_instructions=spec_inst,
            )

            if not shortfall_eval.is_acceptable_fee:
                return (
                    f"REJECTION ERROR - SHORTFALL PROTOCOL VIOLATION: {shortfall_eval.reasoning} "
                    f"Cannot mark Invoice #{invoice_id} as 'paid'. "
                    f"You MUST call update_status({invoice_id}, status='{shortfall_eval.decision}', reasoning='{shortfall_eval.reasoning}')"
                )

            # Valid match passed all checks and shortfall protocol
            ledger.is_matched = True
            ledger.matched_invoice_id = invoice.id
            invoice.matched_ledger_id = ledger.id
            invoice.status = InvoiceStatus.PAID.value

            # Enrich reasoning with shortfall audit notes if fee occurred
            if shortfall_eval.shortfall_amount > 0 and shortfall_eval.audit_notes:
                invoice.reasoning = f"{final_reasoning} | {shortfall_eval.audit_notes}"
                invoice.resolution_notes = f"{final_reasoning} | {shortfall_eval.audit_notes}"
            else:
                invoice.reasoning = final_reasoning
                invoice.resolution_notes = final_reasoning

            # Add to consumed set
            new_consumed = set(consumed)
            new_consumed.add(matched_ledger_id)
            _consumed_ledger_ids.set(new_consumed)

        elif clean_status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value:
            if "partial" in final_reasoning.lower() and "partial payment detected" not in final_reasoning.lower():
                final_reasoning = f"Partial payment detected: {final_reasoning}"

            # If invoice previously pointed to a ledger, detach it safely
            if invoice.matched_ledger_id:
                old_ledger = await session.get(BankLedger, invoice.matched_ledger_id)
                if old_ledger and old_ledger.matched_invoice_id == invoice.id:
                    old_ledger.is_matched = False
                    old_ledger.matched_invoice_id = None
                invoice.matched_ledger_id = None

            invoice.status = clean_status
            invoice.reasoning = final_reasoning
            invoice.resolution_notes = final_reasoning

            if not invoice.vendor_email:
                invoice.vendor_email = infer_vendor_email(invoice.vendor_name)
            invoice.draft_email_content = None
            logger.info("Flagged Invoice #%d for human review. Email draft generation deferred to user request.", invoice_id)

        await session.commit()
        logger.info("🛠️ [Tool: update_status] Updated Invoice #%d -> '%s'.", invoice_id, clean_status)
        return f"Successfully updated Invoice #{invoice_id} to status='{clean_status}'."


# ---------------------------------------------------------------------------
# 3. System Prompt & ReAct Agent Construction
# ---------------------------------------------------------------------------
def get_system_prompt(
    special_instructions: Optional[str] = None,
    expected_fee_pct: Optional[float] = None,
    max_fee_amount: Optional[float] = None,
) -> str:
    """Generate dynamic system prompt with 5-layer shortfall protocol, anti-duplicate rules, and user instructions."""
    fee_pct_str = f"{expected_fee_pct:.1f}%" if expected_fee_pct else "5.0%"
    max_fee_str = f"${max_fee_amount:.2f}" if max_fee_amount else "$100.00"

    user_instructions_block = ""
    if special_instructions and special_instructions.strip():
        user_instructions_block = f"""
### USER SPECIAL RECONCILIATION INSTRUCTIONS (PRIORITY GUIDANCE):
"{special_instructions.strip()}"
Follow the user's custom instructions, specific vendor allowances, and rules above with the highest priority.
"""

    return f"""You are SynaptiFi, an autonomous AI CFO Agent specializing in intelligent invoice reconciliation and exception handling.

Your objective is to reconcile all pending vendor invoices against bank ledger records using your provided tools:
1. `get_pending_invoices`: Retrieve all pending invoices awaiting reconciliation.
2. `search_ledger`: Search unmatched bank ledger deposits by vendor keywords or approximate amounts.
3. `update_status`: Update the invoice status to 'paid' or 'exception_human_review' with your detailed reasoning and matched bank ledger ID.

### 5-LAYER SHORTFALL & BANK FEE PROTOCOL:
When an invoice amount exceeds the received payment amount (Shortfall = Invoice Amount - Received Amount):
- **Layer 1: SHORTFALL % CHECK**:
  shortfall_pct = (shortfall / invoice_amount) * 100.
  IF shortfall_pct > {fee_pct_str} -> EXCEPTION (Bada gap, fraud/underpayment risk. Flag for human review).
  IF shortfall_pct <= {fee_pct_str} -> Proceed to Layer 2.
- **Layer 2: ABSOLUTE LIMIT CHECK**:
  IF shortfall > {max_fee_str} -> EXCEPTION (Dollar gap exceeds ceiling limit. Flag for human review).
  IF shortfall <= {max_fee_str} -> Proceed to Layer 3.
- **Layer 3: FEE PATTERN CHECK**:
  Verify 90-day vendor history in database:
  * Consistent fee pattern in past payments -> Auto-accept as 'paid' with fee audit note.
  * Vendor historically shows ZERO fee cuts -> EXCEPTION ("Anomalous shortfall — verify with human review").
  * Inconclusive / new vendor -> Proceed to Layer 4.
- **Layer 4: ROUND-AMOUNT / FEE-SIGNATURE CHECK**:
  Standard bank fee signatures:
  * Flat round amounts ($5, $10, $15, $20, $25, $30, $35, $40, $45, $50, $75, $100).
  * Standard percentages (0.5%, 1%, 1.5%, 2%, 2.5%, 3%) or transaction description mentions wire/ACH fee.
  IF signature matches -> Auto-accept as 'paid' with fee audit note.
- **Layer 5: SPLIT & MULTI-TRANSACTION ROUTING**:
  In Phase 1, you MUST ONLY match 1 single invoice to 1 single bank transaction.
  IF an invoice cannot be satisfied by any single bank transaction:
  Flag it as 'exception_human_review'. Phase 2 Split Agent will automatically evaluate multi-transaction split combinations for same vendor.
  NEVER attempt to combine multiple transactions into 'paid' during Phase 1.

### CRITICAL ANTI-DUPLICATE & TRANSACTION REUSE PROTECTION:
1. Every bank ledger transaction can ONLY be matched ONCE to exactly ONE invoice.
2. Once you call `update_status` with `matched_ledger_id=X`, bank transaction X is PERMANENTLY CONSUMED and passed.
3. NEVER attempt to match bank transaction X to another invoice!
4. If multiple invoices have the same dollar amount and vendor name, you MUST find a SEPARATE, UNMATCHED bank transaction for each one.
5. If there is only ONE bank transaction for that amount, you can ONLY match ONE invoice to it. For the second invoice, you CANNOT reuse that transaction.
6. Reusing bank ledger IDs across multiple invoices causes critical accounting imbalances and will be REJECTED.
{user_instructions_block}
### Workflow & Two-Phase Reconciliation Policy:
1. Start by calling `get_pending_invoices()` to discover what needs processing.
2. Phase 1 Execution (1:1 Matching Only):
   - For EACH pending invoice returned:
     - Call `search_ledger(vendor_keyword, approximate_amount)` with the vendor name and amount.
     - Check if an unmatched SINGLE transaction satisfies Layer 1-4 fee protocol.
     - If matched, call `update_status(invoice_id, status='paid', reasoning='...', matched_ledger_id=<id>)`. That transaction is permanently consumed.
     - If no single transaction matches, call `update_status(invoice_id, status='exception_human_review', reasoning='...')`.
3. Every pending invoice MUST have its status updated to either 'paid' or 'exception_human_review'.
4. Conclude with a clear summary table of total processed, paid, and exceptions.
"""


def build_react_agent(
    special_instructions: Optional[str] = None,
    expected_fee_pct: Optional[float] = None,
    max_fee_amount: Optional[float] = None,
    llm: Optional[ChatOpenAI] = None,
):
    """Build compiled LangGraph ReAct agent bound to tools and dynamic 5-layer prompt."""
    if llm is None:
        llm = get_react_llm()
    if llm is None:
        return None
    tools = [get_pending_invoices, search_ledger, update_status]
    prompt = get_system_prompt(
        special_instructions=special_instructions,
        expected_fee_pct=expected_fee_pct,
        max_fee_amount=max_fee_amount,
    )
    return create_react_agent(llm, tools=tools, prompt=prompt)


# ---------------------------------------------------------------------------
# 4. Deterministic Fuzzy Reconciler with 5-Layer Shortfall Protocol
# ---------------------------------------------------------------------------
async def _fallback_reconciliation(
    pending_invoices: List[Dict[str, Any]],
    user_id: Optional[int] = None,
    special_instructions: Optional[str] = None,
    expected_fee_pct: Optional[float] = None,
    max_fee_amount: Optional[float] = None,
) -> Dict[str, Any]:
    """Graceful fallback performing fuzzy reconciliation with full 5-Layer Shortfall Protocol."""
    paid_count = 0
    exception_count = 0
    details = []

    async with AsyncSessionLocal() as session:
        # Phase 1: Involve ONLY bank ledgers where ai_brand_extraction is present (not null and not empty)
        ledger_query = select(BankLedger).where(
            BankLedger.is_matched.is_(False),
            BankLedger.matched_invoice_id.is_(None),
            BankLedger.ai_brand_extraction.isnot(None),
            BankLedger.ai_brand_extraction != "",
        )
        if user_id is not None:
            ledger_query = ledger_query.where(BankLedger.user_id == user_id)
        ledger_res = await session.execute(ledger_query.order_by(BankLedger.id.asc()))
        available_ledgers = list(ledger_res.scalars().all())

        # Batch resolve distinct vendors and core brands with AI upfront
        distinct_vendors = sorted(list(set(item.get("vendor_name", "") for item in pending_invoices if item.get("vendor_name"))))
        from ai_entity_resolver import (
            extract_party_from_description,
            resolve_vendors_with_ai,
            load_historical_vendor_associations,
            resolve_core_brands_with_ai,
            get_core_brand_sync,
            is_core_brand_match,
            resolve_copartner_brands_with_ai,
            is_copartner_brand_match,
        )
        await load_historical_vendor_associations(session, user_id)
        distinct_parties = sorted(list(set(extract_party_from_description(l.description) for l in available_ledgers if l.description)))
        distinct_parties = [p for p in distinct_parties if p and len(p) >= 3]
        if distinct_vendors and distinct_parties:
            await resolve_vendors_with_ai(distinct_vendors, distinct_parties)
        if distinct_vendors:
            await resolve_core_brands_with_ai(distinct_vendors)

        consumed_ledgers_in_run: Dict[int, int] = {}  # ledger_id -> matched_invoice_id
        matched_invoice_ids_phase1: Set[int] = set()

        # -------------------------------------------------------------------------
        # PASS 1A: Direct Core Brand Match based on 5-layer shortfall protocol
        # -------------------------------------------------------------------------
        for item in pending_invoices:
            invoice = await session.get(Invoice, item["id"])
            if not invoice:
                continue

            inv_amt = round(float(invoice.amount), 2)
            inv_brand = get_core_brand_sync(invoice.vendor_name)
            vendor_tokens = [t.lower() for t in re.split(r"[\s\-_]+", invoice.vendor_name) if len(t) >= 2]
            acronym = "".join(t[0].lower() for t in vendor_tokens)
            vendor_normalized = invoice.vendor_name.lower().strip()

            match = None
            eval_result: Optional[ShortfallEvaluationResult] = None

            # Check matching ledgers among currently available (unconsumed) transactions
            for ledger in available_ledgers:
                if ledger.id in consumed_ledgers_in_run:
                    continue
                l_brand = (ledger.ai_brand_extraction or "").strip().lower()
                has_vendor = is_core_brand_match(inv_brand, l_brand)
                if not has_vendor:
                    desc_lower = ledger.description.lower()
                    has_vendor = (
                        any(tok in desc_lower for tok in vendor_tokens)
                        or (acronym and acronym in desc_lower)
                        or (vendor_normalized and vendor_normalized in desc_lower)
                    )
                if not has_vendor:
                    has_vendor = await is_description_for_vendor_ai(invoice.vendor_name, ledger.description or "")

                if not (has_vendor or len(available_ledgers) == 1):
                    continue

                # Run 5-Layer Shortfall & Bank Fee Evaluation
                res = await evaluate_shortfall_5_layers(
                    session=session,
                    invoice=invoice,
                    candidate_ledger=ledger,
                    user_id=user_id,
                    custom_fee_pct=expected_fee_pct,
                    custom_max_fee_amount=max_fee_amount,
                    special_instructions=special_instructions,
                )

                if res.is_acceptable_fee:
                    match = ledger
                    eval_result = res
                    break

            if match is not None and eval_result is not None:
                invoice.status = InvoiceStatus.PAID.value
                invoice.matched_ledger_id = match.id

                fee_note = eval_result.audit_notes or eval_result.reasoning
                reasoning = (
                    f"Phase 1 Direct Match: Matched with Bank Ledger #{match.id} (${match.received_amount:.2f}) "
                    f"on {match.transaction_date}. Memo: '{match.description}'. Rationale: {fee_note}."
                )
                invoice.reasoning = reasoning
                invoice.resolution_notes = reasoning
                invoice.ai_reconciliation_scheduled = False
                invoice.reconciliation_date = None
                invoice.payment_terms_days = None
                match.is_matched = True
                match.matched_invoice_id = invoice.id
                consumed_ledgers_in_run[match.id] = invoice.id
                if match in available_ledgers:
                    available_ledgers.remove(match)
                paid_count += 1
                matched_invoice_ids_phase1.add(invoice.id)

                details.append({
                    "invoice_id": invoice.id,
                    "invoice_number": invoice.invoice_number,
                    "vendor_name": invoice.vendor_name,
                    "amount": inv_amt,
                    "status": "paid",
                    "matched_ledger_id": match.id,
                    "notes": reasoning,
                })

        # -------------------------------------------------------------------------
        # PASS 1B: AI Co-Partner / Parent Company Brand Match based on AI knowledge
        # -------------------------------------------------------------------------
        unmatched_pass1a = [item for item in pending_invoices if item["id"] not in matched_invoice_ids_phase1]
        if unmatched_pass1a and available_ledgers:
            unmatched_v_brands = list(set(
                get_core_brand_sync(item.get("vendor_name", ""))
                for item in unmatched_pass1a
                if get_core_brand_sync(item.get("vendor_name", ""))
            ))
            avail_l_brands = list(set(
                (l.ai_brand_extraction or "").strip().lower()
                for l in available_ledgers
                if l.id not in consumed_ledgers_in_run and l.ai_brand_extraction
            ))
            if unmatched_v_brands and avail_l_brands:
                await resolve_copartner_brands_with_ai(unmatched_v_brands, avail_l_brands)

            for item in unmatched_pass1a:
                if item["id"] in matched_invoice_ids_phase1:
                    continue
                invoice = await session.get(Invoice, item["id"])
                if not invoice:
                    continue

                inv_amt = round(float(invoice.amount), 2)
                inv_brand = get_core_brand_sync(invoice.vendor_name)

                match = None
                eval_result: Optional[ShortfallEvaluationResult] = None

                for ledger in available_ledgers:
                    if ledger.id in consumed_ledgers_in_run:
                        continue
                    l_brand = (ledger.ai_brand_extraction or "").strip().lower()
                    if not is_copartner_brand_match(inv_brand, l_brand):
                        continue

                    # Run 5-Layer Shortfall & Bank Fee Evaluation
                    res = await evaluate_shortfall_5_layers(
                        session=session,
                        invoice=invoice,
                        candidate_ledger=ledger,
                        user_id=user_id,
                        custom_fee_pct=expected_fee_pct,
                        custom_max_fee_amount=max_fee_amount,
                        special_instructions=special_instructions,
                    )

                    if res.is_acceptable_fee:
                        match = ledger
                        eval_result = res
                        break

                if match is not None and eval_result is not None:
                    invoice.status = InvoiceStatus.PAID.value
                    invoice.matched_ledger_id = match.id

                    fee_note = eval_result.audit_notes or eval_result.reasoning
                    reasoning = (
                        f"Phase 1 AI Co-Partner Match: Matched with Bank Ledger #{match.id} (${match.received_amount:.2f}) "
                        f"on {match.transaction_date}. Memo: '{match.description}'. "
                        f"(AI Knowledge: Invoice vendor '{invoice.vendor_name}' [{inv_brand}] paid via corporate partner/parent '{match.ai_brand_extraction}'). "
                        f"Rationale: {fee_note}."
                    )
                    invoice.reasoning = reasoning
                    invoice.resolution_notes = reasoning
                    invoice.ai_reconciliation_scheduled = False
                    invoice.reconciliation_date = None
                    invoice.payment_terms_days = None
                    match.is_matched = True
                    match.matched_invoice_id = invoice.id
                    consumed_ledgers_in_run[match.id] = invoice.id
                    if match in available_ledgers:
                        available_ledgers.remove(match)
                    paid_count += 1
                    matched_invoice_ids_phase1.add(invoice.id)

                    details.append({
                        "invoice_id": invoice.id,
                        "invoice_number": invoice.invoice_number,
                        "vendor_name": invoice.vendor_name,
                        "amount": inv_amt,
                        "status": "paid",
                        "matched_ledger_id": match.id,
                        "notes": reasoning,
                    })

        # -------------------------------------------------------------------------
        # Exception & Flagging for Remaining Unmatched Invoices
        # -------------------------------------------------------------------------
        for item in pending_invoices:
            if item["id"] in matched_invoice_ids_phase1:
                continue
            invoice = await session.get(Invoice, item["id"])
            if not invoice:
                continue
            inv_amt = round(float(invoice.amount), 2)
            vendor_tokens = [t.lower() for t in re.split(r"[\s\-_]+", invoice.vendor_name) if len(t) >= 2]
            acronym = "".join(t[0].lower() for t in vendor_tokens)
            vendor_normalized = invoice.vendor_name.lower().strip()

            # Check if this invoice has the same amount/vendor as an already consumed ledger in this run
            duplicate_consumed = None
            for c_lid, prev_inv_id in consumed_ledgers_in_run.items():
                c_led = await session.get(BankLedger, c_lid)
                if c_led and round(float(c_led.received_amount), 2) == inv_amt:
                    c_desc = c_led.description.lower()
                    if any(tok in c_desc for tok in vendor_tokens) or (acronym and acronym in c_desc):
                        duplicate_consumed = (c_lid, prev_inv_id, round(float(c_led.received_amount), 2))
                        break

            # Check for partial payment
            partial_match = None
            for entry in available_ledgers:
                if entry.id in consumed_ledgers_in_run:
                    continue
                entry_amount = round(float(entry.received_amount), 2)
                desc_lower = entry.description.lower()
                has_vendor = vendor_normalized in desc_lower or any(tok in desc_lower for tok in vendor_tokens) or (f"inv-{invoice.id}" in desc_lower)
                if has_vendor and (0 < entry_amount < inv_amt):
                    partial_match = entry
                    break

            if duplicate_consumed:
                invoice.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
                invoice.matched_ledger_id = None
                invoice.ai_reconciliation_scheduled = False
                invoice.reconciliation_date = None
                invoice.payment_terms_days = None
                c_lid, prev_inv_id, c_amt = duplicate_consumed
                reasoning = (
                    f"AI Agent Flagged: Duplicate match exception. Bank Ledger #{c_lid} (${c_amt:,.2f}) "
                    f"matches this amount (${inv_amt:,.2f}) and vendor, but was already reconciled to Invoice #{prev_inv_id}. "
                    f"No separate bank payment deposit exists for Invoice #{invoice.id}. "
                    f"Requires human review to request remittance advice or locate missing payment deposit."
                )
                exception_count += 1
            elif partial_match is not None:
                invoice.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
                invoice.matched_ledger_id = None
                invoice.ai_reconciliation_scheduled = False
                invoice.reconciliation_date = None
                invoice.payment_terms_days = None
                reasoning = (
                    f"Phase 1 Exception: Single transaction did not fully satisfy invoice (${inv_amt:,.2f}). "
                    f"Unmatched deposit found in Bank Ledger #{partial_match.id} (${partial_match.received_amount:,.2f}). "
                    f"Routed to Phase 2 Split Reconciliation for multi-transaction combination review."
                )
                invoice.reasoning = reasoning
                invoice.resolution_notes = reasoning
                exception_count += 1
            elif invoice.ai_reconciliation_scheduled and invoice.reconciliation_date:
                recon_date = invoice.reconciliation_date
                today = date.today()
                if today < recon_date:
                    # Within payment terms: this invoice reconciliation in this data not before this date
                    invoice.status = InvoiceStatus.PENDING.value
                    invoice.matched_ledger_id = None
                    reasoning = (
                        f"AI Payment Terms Guard: Within payment terms (Net {invoice.payment_terms_days or 30}d). "
                        f"Payment due: {invoice.due_date}. Scheduled reconciliation date: {recon_date}. "
                        f"Reconciliation and overdue alerts will activate on {recon_date}."
                    )
                else:
                    invoice.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
                    invoice.matched_ledger_id = None
                    invoice.ai_reconciliation_scheduled = False
                    invoice.reconciliation_date = None
                    invoice.payment_terms_days = None
                    reasoning = (
                        f"AI Scheduled Reconciliation: Scheduled date reached ({recon_date}). "
                        f"No matching bank deposit found for ${inv_amt:,.2f}. "
                        f"Sent to Exception Review Queue for human review."
                    )
                    exception_count += 1
            else:
                # General invoice (ai_reconciliation_scheduled is False)
                invoice.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
                invoice.matched_ledger_id = None
                invoice.ai_reconciliation_scheduled = False
                invoice.reconciliation_date = None
                invoice.payment_terms_days = None
                reasoning = (
                    f"AI Agent Flagged: Unmatched invoice. No matching bank deposit located for ${inv_amt:,.2f} "
                    f"from {invoice.vendor_name}. Transferred to Exception Review Queue for human review."
                )
                exception_count += 1

            invoice.reasoning = reasoning
            invoice.resolution_notes = reasoning
            if not invoice.vendor_email:
                invoice.vendor_email = infer_vendor_email(invoice.vendor_name)

            invoice.draft_email_content = None

            details.append({
                "invoice_id": invoice.id,
                "invoice_number": invoice.invoice_number,
                "vendor_name": invoice.vendor_name,
                "amount": inv_amt,
                "status": invoice.status,
                "matched_ledger_id": None,
                "notes": reasoning,
            })

        await session.commit()

        # Phase 2: Automatically trigger AI Split Agent for exception invoices from THIS run
        all_pending_ids = [p["id"] for p in pending_invoices]
        exception_ids_this_run = [
            p["id"] for p in pending_invoices
            if (await session.get(Invoice, p["id"])).status != InvoiceStatus.PAID.value
        ]
        split_agent_summary = None
        if exception_ids_this_run:
            try:
                from split_agent import run_split_agent
                split_agent_summary = await run_split_agent(
                    db=session,
                    exception_invoice_ids=exception_ids_this_run,
                    user_id=user_id,
                    fee_pct=expected_fee_pct or 5.0,
                    fee_ceiling=max_fee_amount or 100.0,
                    special_instructions=special_instructions,
                )
                await session.commit()
            except Exception as e:
                logger.warning("Error running AI Split Agent in fallback reconciliation: %s", e)

        # Trigger automated payment terms reminder dispatch for overdue invoices
        try:
            await process_payment_terms_reminders(session=session, user_id=user_id)
        except Exception as e:
            logger.warning("Error running process_payment_terms_reminders in fallback: %s", e)

        # Re-fetch processed invoices from session to update counts and details accurately
        refreshed_res = await session.execute(select(Invoice).where(Invoice.id.in_(all_pending_ids)))
        refreshed_invoices = list(refreshed_res.scalars().all())

        paid_count = sum(1 for inv in refreshed_invoices if inv.status == InvoiceStatus.PAID.value)
        exception_count = sum(1 for inv in refreshed_invoices if inv.status != InvoiceStatus.PAID.value)

        details = [
            {
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "amount": float(inv.amount),
                "status": inv.status,
                "matched_ledger_id": inv.matched_ledger_id,
                "notes": inv.reasoning or inv.resolution_notes,
            }
            for inv in refreshed_invoices
        ]

    return {
        "status": "completed",
        "message": f"Autonomous reconciliation complete. Reconciled {paid_count} of {len(pending_invoices)} invoice(s).",
        "processed": len(pending_invoices),
        "paid": paid_count,
        "exceptions": exception_count,
        "total_processed": len(pending_invoices),
        "reconciled_paid_count": paid_count,
        "flagged_exception_count": exception_count,
        "split_agent": split_agent_summary,
        "details": details,
    }


# ---------------------------------------------------------------------------
# 5. Autonomous Execution Entry Point
# ---------------------------------------------------------------------------
async def run_autonomous_agent(
    user_id: Optional[int] = None,
    special_instructions: Optional[str] = None,
    expected_fee_pct: Optional[float] = None,
    max_fee_amount: Optional[float] = None,
) -> Dict[str, Any]:
    """Autonomously execute the ReAct agent to reconcile all pending invoices for a specific user.

    Incorporates the 5-Layer Shortfall Protocol, Anti-Duplicate Protection, and User Special Instructions.
    """
    logger.info("🤖 Starting Autonomous AutoCFO ReAct Agent run for user %s...", user_id)
    if special_instructions:
        logger.info("📝 User Special Instructions: %s", special_instructions)
    if expected_fee_pct is not None:
        logger.info("📊 Expected Fee Cut Percentage: %.2f%%", expected_fee_pct)
    if max_fee_amount is not None:
        logger.info("💵 Max Fee Dollar Ceiling: $%.2f", max_fee_amount)

    # Initialize execution contextvars
    _current_agent_user_id.set(user_id)
    _consumed_ledger_ids.set(set())
    _current_special_instructions.set(special_instructions)
    _current_expected_fee_pct.set(expected_fee_pct)
    _current_max_fee_amount.set(max_fee_amount)

    # 1. Fetch current pending invoices count and IDs
    async with AsyncSessionLocal() as session:
        query = (
            select(Invoice)
            .where(Invoice.status == InvoiceStatus.PENDING.value)
        )
        if user_id is not None:
            query = query.where(Invoice.user_id == user_id)
        query = query.order_by(Invoice.id.asc())

        res = await session.execute(query)
        pending_invoices = [
            {
                "id": i.id,
                "invoice_number": i.invoice_number,
                "vendor_name": i.vendor_name,
                "amount": float(i.amount),
                "due_date": str(i.due_date),
            }
            for i in res.scalars().all()
        ]

    total_pending = len(pending_invoices)
    if total_pending == 0:
        logger.info("🤖 No pending invoices found. Reconciliation complete.")
        return {
            "status": "completed",
            "message": "No pending invoices found awaiting reconciliation.",
            "processed": 0,
            "paid": 0,
            "exceptions": 0,
            "total_processed": 0,
            "reconciled_paid_count": 0,
            "flagged_exception_count": 0,
            "details": [],
        }

    pending_ids = [p["id"] for p in pending_invoices]
    logger.info("🤖 Identified %d pending invoice(s) to reconcile: %s", total_pending, pending_ids)

    # Pre-resolve distinct vendors with AI batch call upfront to populate cache
    try:
        distinct_vendors = sorted(list(set(p.get("vendor_name", "") for p in pending_invoices if p.get("vendor_name"))))
        from ai_entity_resolver import extract_party_from_description, resolve_vendors_with_ai
        async with AsyncSessionLocal() as session:
            l_res = await session.execute(select(BankLedger.description).where(BankLedger.is_matched.is_(False)))
            distinct_parties = sorted(list(set(extract_party_from_description(d) for d in l_res.scalars().all() if d)))
            distinct_parties = [p for p in distinct_parties if p and len(p) >= 3]
            if distinct_vendors and distinct_parties:
                await resolve_vendors_with_ai(distinct_vendors, distinct_parties)
    except Exception as e:
        logger.warning("Could not pre-resolve vendors with AI in autonomous agent: %s", e)

    # 2. Multi-tier LLM Agent execution with automatic failover:
    # Tier 1: AWS Bedrock (openai.gpt-6-luna)
    # Tier 2: Vercel AI SDK Gateway (openai/gpt-6-luna)
    # Tier 3: Fireworks AI & LangChain (minimax-m3)
    # Tier 4: Deterministic 5-Layer Shortfall Protocol Engine
    prompt_msg = f"Reconcile all {total_pending} pending invoices autonomously now using your tools according to the 5-layer shortfall protocol and anti-duplicate rules."
    if special_instructions:
        prompt_msg += f" Special user instructions: {special_instructions}"

    reconciliation_succeeded = False

    # Tier 1: AWS Bedrock (openai.gpt-6-luna)
    bedrock_llm = get_bedrock_llm()
    if bedrock_llm is not None:
        try:
            logger.info("🤖 [Tier 1] Invoking LangGraph ReAct Agent with AWS Bedrock (openai.gpt-6-luna)...")
            agent_bedrock = build_react_agent(
                special_instructions=special_instructions,
                expected_fee_pct=expected_fee_pct,
                max_fee_amount=max_fee_amount,
                llm=bedrock_llm,
            )
            await agent_bedrock.ainvoke({"messages": [("user", prompt_msg)]})
            logger.info("🤖 LangGraph ReAct Agent with AWS Bedrock completed execution.")
            reconciliation_succeeded = True
        except Exception as e:
            logger.warning("⚠️ AWS Bedrock reconciliation failed: %s. Failing over to Vercel AI SDK (openai/gpt-6-luna)...", e)

    # Tier 2: Vercel AI SDK Gateway (openai/gpt-6-luna)
    if not reconciliation_succeeded:
        vercel_llm = get_vercel_llm()
        if vercel_llm is not None:
            try:
                logger.info("🤖 [Tier 2] Invoking LangGraph ReAct Agent with Vercel AI SDK (openai/gpt-6-luna)...")
                agent_vercel = build_react_agent(
                    special_instructions=special_instructions,
                    expected_fee_pct=expected_fee_pct,
                    max_fee_amount=max_fee_amount,
                    llm=vercel_llm,
                )
                await agent_vercel.ainvoke({"messages": [("user", prompt_msg)]})
                logger.info("🤖 LangGraph ReAct Agent with Vercel AI SDK completed execution.")
                reconciliation_succeeded = True
            except Exception as e:
                logger.warning("⚠️ Vercel AI SDK reconciliation failed: %s. Failing over to Fireworks AI & LangChain...", e)

    # Tier 3: Fireworks AI & LangChain
    if not reconciliation_succeeded:
        fireworks_llm = get_fireworks_llm()
        if fireworks_llm is not None:
            try:
                logger.info("🤖 [Tier 3] Invoking LangGraph ReAct Agent with Fireworks AI & LangChain...")
                agent_fireworks = build_react_agent(
                    special_instructions=special_instructions,
                    expected_fee_pct=expected_fee_pct,
                    max_fee_amount=max_fee_amount,
                    llm=fireworks_llm,
                )
                await agent_fireworks.ainvoke({"messages": [("user", prompt_msg)]})
                logger.info("🤖 LangGraph ReAct Agent with Fireworks AI completed execution.")
                reconciliation_succeeded = True
            except Exception as e:
                logger.warning("⚠️ Fireworks AI reconciliation failed: %s. Engaging deterministic rule engine...", e)

    # Tier 4: Fallback to Deterministic 5-Layer Shortfall Engine
    if not reconciliation_succeeded:
        logger.info("🤖 All AI LLMs unavailable or failed; executing 5-layer deterministic fuzzy reconciliation engine.")
        return await _fallback_reconciliation(
            pending_invoices,
            user_id=user_id,
            special_instructions=special_instructions,
            expected_fee_pct=expected_fee_pct,
            max_fee_amount=max_fee_amount,
        )

    # 3. Check database results for the processed invoices
    async with AsyncSessionLocal() as session:
        res = await session.execute(select(Invoice).where(Invoice.id.in_(pending_ids)))
        processed_invoices = res.scalars().all()

        paid_count = 0
        exception_count = 0
        details = []

        for inv in processed_invoices:
            if inv.status == InvoiceStatus.PENDING.value:
                if inv.ai_reconciliation_scheduled and inv.reconciliation_date:
                    recon_d = inv.reconciliation_date
                    if date.today() < recon_d:
                        inv.reasoning = (
                            f"AI Payment Terms Guard: Within payment terms (Net {inv.payment_terms_days or 30}d). "
                            f"Payment due: {inv.due_date}. Scheduled reconciliation date: {recon_d}."
                        )
                        inv.resolution_notes = inv.reasoning
                    else:
                        inv.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
                        inv.ai_reconciliation_scheduled = False
                        inv.reconciliation_date = None
                        inv.payment_terms_days = None
                        inv.reasoning = (
                            f"AI Scheduled Reconciliation: Scheduled date reached ({recon_d}). "
                            f"Payment remains outstanding. Transferred to Exception Review Queue for human review."
                        )
                        inv.resolution_notes = inv.reasoning
                        exception_count += 1
                else:
                    # General invoice: not matched 1:1, route to exception for Phase 2 Split Matching
                    inv.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
                    inv.ai_reconciliation_scheduled = False
                    inv.reconciliation_date = None
                    inv.payment_terms_days = None
                    if not inv.reasoning:
                        inv.reasoning = f"AI ReAct Flagged: No single matching transaction found for ${float(inv.amount):,.2f}. Routed to Phase 2 Split Matching."
                        inv.resolution_notes = inv.reasoning
                    exception_count += 1
            elif inv.status == InvoiceStatus.PAID.value:
                inv.ai_reconciliation_scheduled = False
                inv.reconciliation_date = None
                inv.payment_terms_days = None
                paid_count += 1
            else:
                inv.ai_reconciliation_scheduled = False
                inv.reconciliation_date = None
                inv.payment_terms_days = None
                exception_count += 1

            if inv.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value:
                if not inv.vendor_email:
                    inv.vendor_email = infer_vendor_email(inv.vendor_name)
                inv.draft_email_content = None

        # Automatically trigger AI Split Agent for exception invoices from THIS reconciliation run only
        exception_ids_this_run = [
            inv.id for inv in processed_invoices
            if inv.status != InvoiceStatus.PAID.value
        ]
        split_agent_summary = None
        if exception_ids_this_run:
            try:
                from split_agent import run_split_agent
                split_agent_summary = await run_split_agent(
                    db=session,
                    exception_invoice_ids=exception_ids_this_run,
                    user_id=user_id,
                    fee_pct=expected_fee_pct or 5.0,
                    fee_ceiling=max_fee_amount or 100.0,
                    special_instructions=special_instructions,
                )
            except Exception as e:
                logger.warning("Error running AI Split Agent post-reconciliation: %s", e)

        await session.commit()

        # Re-fetch processed invoices from session to update counts and details accurately
        refreshed_res = await session.execute(select(Invoice).where(Invoice.id.in_(pending_ids)))
        refreshed_invoices = list(refreshed_res.scalars().all())

        paid_count = sum(1 for inv in refreshed_invoices if inv.status == InvoiceStatus.PAID.value)
        exception_count = sum(1 for inv in refreshed_invoices if inv.status != InvoiceStatus.PAID.value)

        # Refresh details with any changes made by split agent (e.g. partial payment routing, reasoning)
        details = [
            {
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "amount": float(inv.amount),
                "status": inv.status,
                "matched_ledger_id": inv.matched_ledger_id,
                "notes": inv.reasoning or inv.resolution_notes,
            }
            for inv in refreshed_invoices
        ]

        # Trigger automated payment terms reminder dispatch for overdue invoices
        try:
            await process_payment_terms_reminders(session=session, user_id=user_id)
        except Exception as e:
            logger.warning("Error running process_payment_terms_reminders: %s", e)

    summary = {
        "status": "completed",
        "message": f"Autonomous reconciliation complete. Reconciled {paid_count} of {total_pending} invoice(s).",
        "processed": total_pending,
        "paid": paid_count,
        "exceptions": exception_count,
        "total_processed": total_pending,
        "reconciled_paid_count": paid_count,
        "flagged_exception_count": exception_count,
        "split_agent": split_agent_summary,
        "details": details,
    }
    logger.info("🎯 Autonomous reconciliation finished: %s", summary)
    return summary


# For backwards compatibility with existing imports
AgentState = Dict[str, Any]
agent_graph = build_react_agent()

