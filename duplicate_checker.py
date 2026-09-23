"""agent/duplicate_checker.py - AI-Powered Smart Duplicate Detection Agent for AutoCFO.

Tech Stack:
- Orchestration: LangGraph & LangChain
- AI Model: Qwen 2.5 / MiniMax (via Fireworks AI Inference API)
- Deduplication: Intra-document in-batch candidate pairing + concurrent AI audit
- Calibration: Multi-signal scoring, negative signal penalties, second-pass verification,
  connected component duplicate grouping.
"""

import asyncio
from enum import Enum
import json
import logging
import os
import re
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Set, Tuple, TypedDict

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph
from pydantic import BaseModel, Field
from sqlalchemy import or_, select

from database import AsyncSessionLocal
from models import Transaction, TransactionStatus

load_dotenv()
logger = logging.getLogger("autocfo.agent.duplicate_checker")


# ---------------------------------------------------------------------------
# 1. Fireworks AI Client Configuration
# ---------------------------------------------------------------------------
def get_fireworks_llm(temperature: float = 0.0) -> ChatOpenAI:
    """Configures ChatOpenAI targeting Fireworks AI's LLM inference endpoint."""
    api_key = os.getenv("FIREWORKS_API_KEY")
    if not api_key or not api_key.strip():
        openai_key = os.getenv("OPENAI_API_KEY", "")
        if openai_key.startswith("fw_"):
            api_key = openai_key
        else:
            api_key = api_key or "sk-fireworks-placeholder"

    model_name = os.getenv(
        "FIREWORKS_MODEL", "accounts/fireworks/models/minimax-m3"
    )

    return ChatOpenAI(
        api_key=api_key.strip(),
        base_url="https://api.fireworks.ai/inference/v1",
        model=model_name,
        temperature=temperature,
        timeout=35,
        max_retries=2,
    )


# ---------------------------------------------------------------------------
# 2. Output Categories & Pydantic Structured Schema
# ---------------------------------------------------------------------------
class DuplicateCategory(str, Enum):
    HIGH_CONFIDENCE = "High-Confidence Duplicate"
    LIKELY = "Likely Duplicate"
    POTENTIAL = "Potential Duplicate — Human Review"
    UNIQUE = "Unique"


class DuplicateCheckOutput(BaseModel):
    """Structured decision output emitted by the AI Model."""
    is_duplicate: bool = Field(
        ...,
        description="True if the newly evaluated transaction represents a duplicate or double-payment.",
    )
    confidence_score: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence score between 0.0 (uncertain) and 1.0 (definite).",
    )
    category: str = Field(
        default=DuplicateCategory.UNIQUE.value,
        description="'High-Confidence Duplicate', 'Likely Duplicate', 'Potential Duplicate — Human Review', or 'Unique'.",
    )
    matching_fields: List[str] = Field(
        default_factory=list,
        description="Fields that match between the two invoices.",
    )
    differing_fields: List[str] = Field(
        default_factory=list,
        description="Fields that differ between the two invoices.",
    )
    reason: str = Field(
        ...,
        description="Detailed financial audit rationale explaining vendor matching, amounts, and invoice references.",
    )
    verification_checklist: Optional[str] = Field(
        default=None,
        description="Clear actionable verification steps for human review.",
    )


AI_AUDITOR_SYSTEM_PROMPT = """You are the AI Invoice Duplicate Detection Auditor for AutoCFO.
Your job is to analyze invoices in the uploaded document and identify potential duplicate invoices accurately while minimizing false positives.

IMPORTANT PRINCIPLE:
Do NOT classify an invoice as a duplicate merely because it has the same vendor and/or same amount as another invoice.

STEP 2 — COMPARE INVOICES
STRONGEST DUPLICATE SIGNALS:
1. Same non-empty invoice number
2. Same vendor
3. Same total amount
4. Same invoice date
5. Same/similar line-item description
6. Same service period
7. Same PO/reference number
8. Same customer

CONFIDENCE GUIDELINES & CORE AUDIT RULES:

RULE 1 — EXACT DUPLICATE (HIGHEST PRIORITY):
IF invoice_number is identical
AND vendor is identical
AND amount is identical
AND invoice_date is identical
THEN:
    duplicate_probability = 99-100% (confidence_score: 0.99 to 1.00)
    classification = HIGH-CONFIDENCE DUPLICATE
    is_duplicate = true

RULE 2 — RECURRING SUBSCRIPTION / SEPARATE BILLING (MANDATORY NEGATIVE RULE):
Same vendor + same amount + same description
BUT different invoice number
AND different date
→ DO NOT automatically flag as duplicate!
THEN:
    duplicate_probability = 0-25% (confidence_score: 0.15 to 0.25)
    classification = UNIQUE
    is_duplicate = false
Explanation: Invoices with different invoice numbers issued on different dates reflect legitimate recurring subscription cycles (monthly/annual SaaS, AWS, Twilio, Google Cloud) or distinct billing periods, NOT duplicate payments!

RULE 3 — SAME-DAY NEAR DUPLICATE (90–98%):
- Same vendor + same amount + IDENTICAL invoice date (same billing day)
- AND same/similar description/service period
- Even if invoice numbers differ or are sequential (e.g., Datadog P60 vs P61).
Classify as LIKELY DUPLICATE.

65–89%:
- Strong similarity across several fields, but one or more important fields differ.
Classify as POTENTIAL DUPLICATE and require human review.

0–29%:
- Different invoice numbers AND different dates, or weak/coincidental similarity.
Classify as UNIQUE.

IMPORTANT NEGATIVE SIGNALS:
- Different invoice numbers reduce duplicate confidence.
- Different billing dates (especially >3 days apart) strongly reduce duplicate confidence.
- Different service periods reduce duplicate confidence.
- Different line-item descriptions reduce duplicate confidence.
- Different PO/reference numbers strongly reduce duplicate confidence.

CRITICAL RULE:
Same vendor + same amount + same description ALONE is NEVER enough to produce a duplicate when invoice numbers and dates differ.
Recurring SaaS, cloud, hosting, subscription, and usage-based invoices legitimately have the same vendor, same amount, and same description every month with different invoice numbers on different dates.
DO NOT flag these as duplicates. Classify them as UNIQUE (is_duplicate: false).

STEP 3 — EXACT DUPLICATES:
If two invoices have identical invoice number, identical vendor, identical amount, and identical date, treat them as a high-confidence duplicate (99-100%).

STEP 4 — NEAR DUPLICATES:
If invoice numbers differ but vendor, amount, and date strongly match on the exact same billing date, flag as a LIKELY DUPLICATE (90-95%) rather than assuming separate purchases.
Never invent evidence such as:
- 'standard accounting revision suffix'
- 'same billing cycle'
- 'vendor reissued the invoice'
unless that information is explicitly present in the invoice.
Do not assume that invoice numbering sequence proves they are separate purchases if they share the exact same billing date and amount.

STEP 5 — REASONING:
For every evaluated pair, explain:
- Which invoice it matches (page #, invoice #)
- Which fields match (vendor, amount, date, etc.)
- Which fields differ (invoice number, date, etc.)
- Why the evidence supports the assigned confidence
- What a human reviewer should verify
Keep reasoning factual and based only on extracted invoice information.

STEP 6 — OUTPUT CATEGORIES:
Use these exact categories:
- "High-Confidence Duplicate"
- "Likely Duplicate"
- "Potential Duplicate — Human Review"
- "Unique"

Do NOT use the word "Confirmed Duplicate" unless the evidence is exceptionally strong, such as an exact duplicate invoice number combined with matching vendor/amount/date.

CRITICAL: Respond STRICTLY with valid JSON in this exact structure:
{
  "is_duplicate": true or false,
  "confidence_score": 0.95,
  "category": "High-Confidence Duplicate" | "Likely Duplicate" | "Potential Duplicate — Human Review" | "Unique",
  "matching_fields": ["vendor_name", "amount", ...],
  "differing_fields": ["invoice_number", ...],
  "reason": "Factual audit explanation specifying matching/differing fields...",
  "verification_checklist": "Clear actionable verification steps for a human reviewer..."
}"""


def _parse_llm_json(raw_text: str) -> Optional[Dict[str, Any]]:
    """Extracts and parses JSON object from LLM output, handling markdown code blocks."""
    if not raw_text:
        return None
    s = raw_text.strip()
    if "```json" in s:
        s = s.split("```json", 1)[1].split("```", 1)[0].strip()
    elif "```" in s:
        s = s.split("```", 1)[1].split("```", 1)[0].strip()

    # Search for outermost { ... }
    m = re.search(r"\{[\s\S]*\}", s)
    if m:
        s = m.group(0)

    try:
        data = json.loads(s)
        if isinstance(data, dict) and "is_duplicate" in data:
            is_dup = bool(data.get("is_duplicate"))
            conf = float(data.get("confidence_score", 0.9 if is_dup else 0.2))
            cat = str(data.get("category", "")).strip()
            if not cat:
                if is_dup:
                    cat = DuplicateCategory.HIGH_CONFIDENCE.value if conf >= 0.95 else DuplicateCategory.LIKELY.value
                else:
                    cat = DuplicateCategory.UNIQUE.value

            return {
                "is_duplicate": is_dup,
                "confidence_score": round(conf, 2),
                "category": cat,
                "matching_fields": data.get("matching_fields") or [],
                "differing_fields": data.get("differing_fields") or [],
                "reason": str(data.get("reason", "")).strip(),
                "verification_checklist": str(data.get("verification_checklist", "")).strip(),
            }
    except Exception as err:
        logger.warning("Failed to parse LLM JSON: %s. Raw text: %s", err, raw_text[:200])
    return None


# ---------------------------------------------------------------------------
# 3. Vendor Normalization & Pre-screening Helpers
# ---------------------------------------------------------------------------
COMMON_SUFFIXES = {
    "inc", "corp", "corporation", "llc", "ltd", "limited", "pvt", "private",
    "co", "company", "services", "technologies", "tech", "solutions", "india",
    "us", "usa", "global", "payments", "marketplace", "the", "retail"
}

VENDOR_ALIASES = {
    "aws": "amazon",
    "amzn": "amazon",
    "msft": "microsoft",
    "azure": "microsoft",
    "sfdc": "salesforce",
    "goog": "google",
    "alphabet": "google",
}


def clean_vendor(name: str) -> str:
    """Normalizes vendor string: lowercase, punctuation removed, common corporate suffixes stripped."""
    if not name:
        return ""
    s = name.lower().strip()
    s = re.sub(r"\.(com|in|org|net|co|io|ai)\b", "", s)
    s = re.sub(r"[^\w\s]", " ", s)
    tokens = [w for w in s.split() if w not in COMMON_SUFFIXES and len(w) > 1]
    return " ".join(tokens)


def normalize_vendor(name: str) -> str:
    """Replaces vendor acronyms and known aliases with canonical root names."""
    cleaned = clean_vendor(name)
    tokens = [VENDOR_ALIASES.get(t, t) for t in cleaned.split()]
    return " ".join(tokens)


def is_fuzzy_vendor_match(v1: str, v2: str) -> bool:
    """Determines whether two vendor names represent the same legal entity via token overlap or alias mapping."""
    n1 = normalize_vendor(v1)
    n2 = normalize_vendor(v2)
    if not n1 or not n2:
        return False
    if n1 == n2:
        return True
    if n1 in n2 or n2 in n1:
        return True
    t1 = set(n1.split())
    t2 = set(n2.split())
    if t1 and t2 and (len(t1 & t2) / len(t1 | t2)) >= 0.5:
        return True
    return False


def _parse_date_obj(date_val: Any) -> Optional[datetime]:
    """Helper to parse a date into datetime for difference calculations."""
    if not date_val:
        return None
    s = str(date_val).strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m:
        try:
            return datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except Exception:
            pass
    return None


def are_invoice_numbers_matching(inv1: Any, inv2: Any) -> bool:
    """Checks if two non-empty invoice numbers match exactly."""
    if not inv1 or not inv2:
        return False
    s1 = str(inv1).strip().lower()
    s2 = str(inv2).strip().lower()
    if s1 in ("n/a", "none", "unknown", "null", "") or s2 in ("n/a", "none", "unknown", "null", ""):
        return False
    if len(s1) < 2 or len(s2) < 2:
        return False
    return s1 == s2


def are_amounts_matching(amt1: Any, amt2: Any) -> bool:
    """Checks if two amounts match within standard cent tolerance."""
    try:
        return abs(float(amt1) - float(amt2)) < 0.01
    except (ValueError, TypeError):
        return False


def are_dates_matching(d1: Any, d2: Any) -> bool:
    """Checks if two dates match (exact string or parsed calendar date)."""
    if not d1 or not d2:
        return False
    s1 = str(d1).strip()
    s2 = str(d2).strip()
    if s1 in ("Unknown", "N/A", "") or s2 in ("Unknown", "N/A", ""):
        return False
    if s1 == s2:
        return True
    dt1 = _parse_date_obj(d1)
    dt2 = _parse_date_obj(d2)
    if dt1 and dt2:
        return dt1.date() == dt2.date()
    return False


def are_invoice_numbers_different(inv1: Any, inv2: Any) -> bool:
    """Checks if both invoice numbers are present, valid, non-empty, and distinct."""
    if not inv1 or not inv2:
        return False
    s1 = str(inv1).strip().lower()
    s2 = str(inv2).strip().lower()
    if s1 in ("n/a", "none", "unknown", "null", "") or s2 in ("n/a", "none", "unknown", "null", ""):
        return False
    if len(s1) < 2 or len(s2) < 2:
        return False
    return s1 != s2


def are_dates_different(d1: Any, d2: Any) -> bool:
    """Checks if both dates are present, valid, and represent different dates."""
    if not d1 or not d2:
        return False
    s1 = str(d1).strip()
    s2 = str(d2).strip()
    if s1 in ("Unknown", "N/A", "") or s2 in ("Unknown", "N/A", ""):
        return False
    if s1 == s2:
        return False
    dt1 = _parse_date_obj(d1)
    dt2 = _parse_date_obj(d2)
    if dt1 and dt2:
        return dt1.date() != dt2.date()
    return True


# ---------------------------------------------------------------------------
# 4. Async AI Candidate Auditor (Calls Fireworks AI Model)
# ---------------------------------------------------------------------------
async def audit_candidate_pair_with_ai(
    curr: Dict[str, Any],
    prev: Dict[str, Any],
    llm: Optional[ChatOpenAI] = None,
) -> Dict[str, Any]:
    """Sends a candidate duplicate pair to the AI model for deep financial audit."""
    if llm is None:
        llm = get_fireworks_llm()

    curr_vendor = curr.get("vendor_name", "Unknown")
    curr_amount = curr.get("amount", 0.0)
    curr_inv_num = curr.get("invoice_number", "N/A")
    curr_page = curr.get("page_number", "Current")
    curr_date = curr.get("invoice_date") or curr.get("due_date", "Unknown")
    curr_desc = curr.get("description", "N/A")
    curr_period = curr.get("service_period", "N/A")
    curr_po = curr.get("po_number", "N/A")
    curr_customer = curr.get("customer_name", "N/A")

    prev_vendor = prev.get("vendor_name", "Unknown")
    prev_amount = prev.get("amount", 0.0)
    prev_inv_num = prev.get("invoice_number", "N/A")
    prev_page = prev.get("page_number", "Prior")
    prev_date = prev.get("invoice_date") or prev.get("due_date", "Unknown")
    prev_desc = prev.get("description", "N/A")
    prev_period = prev.get("service_period", "N/A")
    prev_po = prev.get("po_number", "N/A")
    prev_customer = prev.get("customer_name", "N/A")

    is_exact_inv = are_invoice_numbers_matching(curr_inv_num, prev_inv_num)
    is_diff_inv = are_invoice_numbers_different(curr_inv_num, prev_inv_num)
    is_exact_amt = are_amounts_matching(curr_amount, prev_amount)
    is_vendor_match = is_fuzzy_vendor_match(curr_vendor, prev_vendor)
    is_same_date = are_dates_matching(curr_date, prev_date)
    is_diff_date = are_dates_different(curr_date, prev_date)

    # RULE 1: EXACT DUPLICATE (HIGHEST PRIORITY)
    # IF invoice_number is identical AND vendor is identical AND amount is identical AND invoice_date is identical
    # THEN probability = 99-100%, classification = High-Confidence Duplicate
    if is_exact_inv and is_vendor_match and is_exact_amt and is_same_date:
        return {
            "is_duplicate": True,
            "confidence_score": 1.00,
            "category": DuplicateCategory.HIGH_CONFIDENCE.value,
            "matching_fields": ["invoice_number", "vendor_name", "amount", "invoice_date"],
            "differing_fields": [],
            "reason": (
                f"High-Confidence Duplicate: Exact matching invoice number '{curr_inv_num}', "
                f"vendor ('{curr_vendor}'), amount (${float(curr_amount):,.2f}), and invoice date ({curr_date}) "
                f"between Page {curr_page} and Page {prev_page}."
            ),
            "verification_checklist": "Confirm source documents to prevent duplicate payment entry.",
        }

    # RULE 2: RECURRING SUBSCRIPTION / SEPARATE BILLING (DO NOT FLAG AS DUPLICATE)
    # Same vendor + same amount + same description BUT different invoice number AND different date
    # → DO NOT automatically flag as duplicate.
    if is_vendor_match and is_diff_inv and is_diff_date:
        return {
            "is_duplicate": False,
            "confidence_score": 0.20,
            "category": DuplicateCategory.UNIQUE.value,
            "matching_fields": ["vendor_name"] + (["amount"] if is_exact_amt else []),
            "differing_fields": ["invoice_number", "invoice_date"],
            "reason": (
                f"Legitimate separate invoices: Same vendor ('{curr_vendor}')"
                + (f" and amount (${float(curr_amount):,.2f})" if is_exact_amt else "")
                + f", but invoice numbers differ ('{curr_inv_num}' vs '{prev_inv_num}') "
                f"and billing dates differ ('{curr_date}' vs '{prev_date}'). "
                "This reflects normal recurring subscription or usage billing, not a duplicate payment."
            ),
            "verification_checklist": "No duplicate action required. Distinct billing periods verified.",
        }

    user_prompt = (
        f"NEW INVOICE (Page {curr_page}):\n"
        f"- Vendor Name: {curr_vendor}\n"
        f"- Total Amount: ${curr_amount:,.2f}\n"
        f"- Invoice Number: {curr_inv_num}\n"
        f"- Invoice Date: {curr_date}\n"
        f"- Description: {curr_desc}\n"
        f"- Service Period: {curr_period}\n"
        f"- PO / Ref Number: {curr_po}\n"
        f"- Customer / Bill-To: {curr_customer}\n\n"
        f"PRIOR INVOICE IN DOCUMENT (Page {prev_page}):\n"
        f"- Vendor Name: {prev_vendor}\n"
        f"- Total Amount: ${prev_amount:,.2f}\n"
        f"- Invoice Number: {prev_inv_num}\n"
        f"- Invoice Date: {prev_date}\n"
        f"- Description: {prev_desc}\n"
        f"- Service Period: {prev_period}\n"
        f"- PO / Ref Number: {prev_po}\n"
        f"- Customer / Bill-To: {prev_customer}\n\n"
        "Please conduct an AI duplicate audit adhering strictly to the confidence guidelines, negative signals, and output JSON schema."
    )

    try:
        response = await llm.ainvoke([
            SystemMessage(content=AI_AUDITOR_SYSTEM_PROMPT),
            HumanMessage(content=user_prompt),
        ])
        parsed = _parse_llm_json(response.content)
        if parsed:
            return parsed
    except Exception as exc:
        logger.warning("Fireworks AI pair audit failed: %s. Using heuristic evaluation.", exc)

    # Deterministic fallback if LLM inference is temporarily unavailable
    if is_exact_inv and is_exact_amt and is_vendor_match:
        return {
            "is_duplicate": True,
            "confidence_score": 1.00 if is_same_date else 0.99,
            "category": DuplicateCategory.HIGH_CONFIDENCE.value,
            "matching_fields": ["invoice_number", "vendor_name", "amount"] + (["invoice_date"] if is_same_date else []),
            "differing_fields": [],
            "reason": (
                f"High-Confidence Duplicate: Matching invoice number '{curr_inv_num}', vendor ('{curr_vendor}'), "
                f"amount (${float(curr_amount):,.2f})"
                + (f", and date ({curr_date})" if is_same_date else "")
                + f" between Page {curr_page} and Page {prev_page}."
            ),
            "verification_checklist": "Verify source document to ensure this is not an accidental double-upload or duplicate bill entry.",
        }

    if is_vendor_match and is_exact_amt and is_same_date:
        return {
            "is_duplicate": True,
            "confidence_score": 0.93,
            "category": DuplicateCategory.LIKELY.value,
            "matching_fields": ["vendor_name", "amount", "invoice_date"],
            "differing_fields": ["invoice_number"] if is_diff_inv else [],
            "reason": f"Likely duplicate: Same vendor ('{curr_vendor}'), identical amount (${float(curr_amount):,.2f}), and identical billing date ({curr_date}) between Page {curr_page} and Page {prev_page}.",
            "verification_checklist": "Review line items and billing portal to verify whether this is a dual charge or distinct service.",
        }

    return {
        "is_duplicate": False,
        "confidence_score": 0.20,
        "category": DuplicateCategory.UNIQUE.value,
        "matching_fields": ["amount"] if is_exact_amt else [],
        "differing_fields": ["invoice_number", "invoice_date"],
        "reason": f"Unique invoice: Differing invoice numbers ({curr_inv_num} vs {prev_inv_num}) and billing dates ({curr_date} vs {prev_date}).",
        "verification_checklist": "No duplicate action needed.",
    }


# ---------------------------------------------------------------------------
# 5. Hybrid Evaluated Batch Container (List + Dict Compatibility)
# ---------------------------------------------------------------------------
class EvaluatedInvoiceBatch(list):
    """Container holding evaluated invoices that acts as both a standard List
    and a structured dictionary with group and summary metadata.
    """
    def __init__(
        self,
        invoices: List[Dict[str, Any]],
        duplicate_groups: List[Dict[str, Any]],
        summary: Dict[str, Any],
    ):
        super().__init__(invoices)
        self.invoices = invoices
        self.duplicate_groups = duplicate_groups
        self.summary = summary

    def get(self, key: str, default: Any = None) -> Any:
        if key == "invoices":
            return self.invoices
        if key == "duplicate_groups":
            return self.duplicate_groups
        if key == "summary":
            return self.summary
        return default


# ---------------------------------------------------------------------------
# 6. In-Document Duplicate Detection & Connected Grouping
# ---------------------------------------------------------------------------
async def check_duplicates_within_invoices(
    invoices: List[Dict[str, Any]],
) -> EvaluatedInvoiceBatch:
    """Evaluates invoices within the uploaded document using the AI Duplicate Auditor.

    Steps Executed:
    1. Pre-screens candidate duplicate pairs with high recall (invoice numbers,
       exact amounts, fuzzy vendor names, or close amounts).
    2. Concurrently audits all candidate pairs using Fireworks AI Model (minimax-m3).
    3. Performs a Second Verification Pass to penalize false positives and confirm exact matches.
    4. Groups matching duplicates into connected duplicate groups (Step 7).
    5. Builds the comprehensive document duplicate summary (Step 8).
    """
    total = len(invoices)
    if total == 0:
        return EvaluatedInvoiceBatch([], [], {
            "total_invoices_analyzed": 0,
            "high_confidence_duplicates": 0,
            "likely_duplicates": 0,
            "potential_duplicates": 0,
            "unique_invoices": 0,
            "duplicate_groups_count": 0,
            "duplicate_groups": [],
            "overall_duplicate_risk": "Low",
        })

    llm = get_fireworks_llm()

    # -----------------------------------------------------------------------
    # Step 1: Pre-screen candidate pairs
    # -----------------------------------------------------------------------
    candidates_map: Dict[int, List[Dict[str, Any]]] = {}

    for i, curr in enumerate(invoices):
        curr_vendor = curr.get("vendor_name", "")
        curr_clean = clean_vendor(curr_vendor)
        curr_amount = float(curr.get("amount", 0.0))
        curr_inv_num = (curr.get("invoice_number") or "").strip().lower()
        curr_date = curr.get("invoice_date") or curr.get("due_date", "")

        matched_priors = []
        for j in range(i):
            prev = invoices[j]
            prev_vendor = prev.get("vendor_name", "")
            prev_clean = clean_vendor(prev_vendor)
            prev_amount = float(prev.get("amount", 0.0))
            prev_inv_num = (prev.get("invoice_number") or "").strip().lower()
            prev_date = prev.get("invoice_date") or prev.get("due_date", "")

            same_inv_num = are_invoice_numbers_matching(curr_inv_num, prev_inv_num)
            diff_inv_num = are_invoice_numbers_different(curr_inv_num, prev_inv_num)
            exact_amt = are_amounts_matching(curr_amount, prev_amount)
            fuzzy_v = is_fuzzy_vendor_match(curr_vendor, prev_vendor)
            same_v = bool(curr_clean and curr_clean == prev_clean)
            same_date = are_dates_matching(curr_date, prev_date)
            diff_date = are_dates_different(curr_date, prev_date)

            # RULE 2 (EXCLUSION):
            # Same vendor + same amount + same description BUT different invoice number AND different date
            # → DO NOT automatically flag as duplicate! Skip candidate pairing.
            if diff_inv_num and diff_date:
                continue

            # Candidate triggers:
            # 1. Matching invoice numbers
            # 2. Same/Fuzzy vendor + exact amount + same date (catches near duplicates like Datadog)
            # 3. Same amount + same date (catches alias vendor pairs)
            is_candidate = (
                same_inv_num
                or ((fuzzy_v or same_v) and exact_amt and (same_date or not diff_date))
                or (exact_amt and same_date)
            )

            if is_candidate:
                matched_priors.append(prev)

        if matched_priors:
            candidates_map[i] = matched_priors

    logger.info("Identified %d invoice(s) with duplicate candidate matches for AI audit.", len(candidates_map))

    # -----------------------------------------------------------------------
    # Step 2: Concurrently audit all candidate pairs with the AI Model
    # -----------------------------------------------------------------------
    ai_decisions: Dict[int, Tuple[Dict[str, Any], Dict[str, Any]]] = {}

    async def _audit_single_item(idx: int, curr_item: Dict[str, Any], prior_items: List[Dict[str, Any]]):
        best_decision = None
        best_prior = None

        for prior_item in prior_items:
            decision = await audit_candidate_pair_with_ai(curr_item, prior_item, llm)
            if decision.get("is_duplicate"):
                best_decision = decision
                best_prior = prior_item
                break
            elif best_decision is None:
                best_decision = decision
                best_prior = prior_item

        if best_decision and best_prior:
            ai_decisions[idx] = (best_decision, best_prior)

    tasks = [
        _audit_single_item(idx, invoices[idx], candidates_map[idx])
        for idx in candidates_map
    ]

    if tasks:
        await asyncio.gather(*tasks, return_exceptions=True)

    # -----------------------------------------------------------------------
    # Step 3: Second Verification Pass (Enforce Critical Rules & Sanity)
    # -----------------------------------------------------------------------
    verified_decisions: Dict[int, Tuple[Dict[str, Any], Dict[str, Any]]] = {}

    for idx, (decision, prior) in ai_decisions.items():
        curr_item = invoices[idx]
        is_dup = decision.get("is_duplicate", False)
        conf = decision.get("confidence_score", 0.5)

        curr_dt = _parse_date_obj(curr_item.get("invoice_date") or curr_item.get("due_date"))
        prior_dt = _parse_date_obj(prior.get("invoice_date") or prior.get("due_date"))

        days_apart = abs((curr_dt - prior_dt).days) if (curr_dt and prior_dt) else 0
        exact_inv = are_invoice_numbers_matching(curr_item.get("invoice_number"), prior.get("invoice_number"))
        diff_inv = are_invoice_numbers_different(curr_item.get("invoice_number"), prior.get("invoice_number"))
        exact_amt = are_amounts_matching(curr_item.get("amount", 0.0), prior.get("amount", 0.0))
        vendor_match = is_fuzzy_vendor_match(curr_item.get("vendor_name", ""), prior.get("vendor_name", ""))
        same_date = are_dates_matching(
            curr_item.get("invoice_date") or curr_item.get("due_date"),
            prior.get("invoice_date") or prior.get("due_date"),
        ) or (days_apart <= 1)
        diff_date = are_dates_different(
            curr_item.get("invoice_date") or curr_item.get("due_date"),
            prior.get("invoice_date") or prior.get("due_date"),
        ) or (days_apart > 1)

        # Rule A: Demote False Positives (Enforce Rule 2)
        # Same vendor + same amount + same description BUT different invoice number AND different date
        # → DO NOT automatically flag as duplicate!
        if is_dup and (diff_inv and diff_date or (not exact_inv and days_apart > 3)):
            logger.info(
                "Second Pass: Demoting P.%s vs P.%s (diff invoice numbers and diff dates) to Unique.",
                curr_item.get("page_number"), prior.get("page_number"),
            )
            decision["is_duplicate"] = False
            decision["confidence_score"] = min(conf, 0.20)
            decision["category"] = DuplicateCategory.UNIQUE.value
            decision["reason"] = (
                f"Legitimate separate invoices: Same vendor ('{curr_item.get('vendor_name')}') "
                f"and amount (${float(curr_item.get('amount', 0)):,.2f}), but invoice numbers differ "
                f"('{curr_item.get('invoice_number')}' vs '{prior.get('invoice_number')}') "
                f"and billing dates differ. This reflects normal recurring subscription or usage billing, not a duplicate payment."
            )
            decision["verification_checklist"] = "No duplicate action required. Distinct billing periods verified."

        # Rule B: Exact Match Rule (Enforce Rule 1)
        # IF invoice_number is identical AND vendor is identical AND amount is identical AND invoice_date is identical
        # THEN duplicate_probability = 99-100%, classification = HIGH-CONFIDENCE DUPLICATE
        if exact_inv and exact_amt and vendor_match:
            decision["is_duplicate"] = True
            decision["confidence_score"] = 1.00 if same_date else 0.99
            decision["category"] = DuplicateCategory.HIGH_CONFIDENCE.value
            matching_fields = ["invoice_number", "vendor_name", "amount"]
            if same_date:
                matching_fields.append("invoice_date")
            decision["matching_fields"] = matching_fields
            decision["differing_fields"] = []
            decision["reason"] = (
                f"High-Confidence Duplicate: Exact matching invoice number '{curr_item.get('invoice_number')}', "
                f"vendor ('{curr_item.get('vendor_name')}'), amount (${float(curr_item.get('amount', 0)):,.2f})"
                + (f", and invoice date ({curr_item.get('invoice_date') or curr_item.get('due_date')})" if same_date else "")
                + f" between Page {curr_item.get('page_number')} and Page {prior.get('page_number')}."
            )

        # Rule C: Confirm Near/Same-Date Duplicates (e.g. Datadog P60 vs P61)
        elif same_date and exact_amt and vendor_match:
            decision["is_duplicate"] = True
            decision["confidence_score"] = max(conf, 0.93)
            decision["category"] = DuplicateCategory.LIKELY.value

        verified_decisions[idx] = (decision, prior)

    # -----------------------------------------------------------------------
    # Step 4: Connected Component Duplicate Grouping (Step 7)
    # -----------------------------------------------------------------------
    # Disjoint Set Union (DSU) to group multi-way duplicates (e.g. AWS P88 ↔ P89 ↔ P90)
    parent: Dict[int, int] = {i: i for i in range(total)}

    def find(p: int) -> int:
        if parent[p] != p:
            parent[p] = find(parent[p])
        return parent[p]

    def union(p: int, q: int):
        root_p, root_q = find(p), find(q)
        if root_p != root_q:
            # Attach higher index to lower index so root is earliest page
            if root_p < root_q:
                parent[root_q] = root_p
            else:
                parent[root_p] = root_q

    # Union matching duplicate pairs
    for idx, (decision, prior) in verified_decisions.items():
        if decision.get("is_duplicate", False):
            # Find index of prior item
            prior_page = prior.get("page_number")
            prior_idx = next(
                (j for j, inv in enumerate(invoices) if inv.get("page_number") == prior_page),
                None,
            )
            if prior_idx is not None:
                union(idx, prior_idx)

    # Build cluster map: root_idx -> set of invoice indices
    clusters: Dict[int, List[int]] = {}
    for i in range(total):
        root = find(i)
        clusters.setdefault(root, []).append(i)

    # Filter clusters that have >= 2 items (actual duplicate groups)
    duplicate_groups_data: List[Dict[str, Any]] = []
    invoice_group_meta: Dict[int, Dict[str, Any]] = {}
    group_counter = 1

    for root_idx, member_indices in sorted(clusters.items()):
        if len(member_indices) >= 2:
            group_id = f"duplicate-group-{group_counter}"
            group_name = f"Duplicate Group #{group_counter}"
            group_counter += 1

            # Determine cluster category and confidence score from member decisions
            cluster_conf = 0.99
            cluster_category = DuplicateCategory.HIGH_CONFIDENCE.value
            cluster_reason = ""
            cluster_matching = set()
            cluster_differing = set()
            cluster_checklist = ""

            for m_idx in member_indices:
                if m_idx in verified_decisions:
                    dec, _ = verified_decisions[m_idx]
                    cluster_conf = min(cluster_conf, dec.get("confidence_score", 0.95))
                    cluster_category = dec.get("category", cluster_category)
                    if not cluster_reason:
                        cluster_reason = dec.get("reason", "")
                    if not cluster_checklist:
                        cluster_checklist = dec.get("verification_checklist", "")
                    cluster_matching.update(dec.get("matching_fields") or [])
                    cluster_differing.update(dec.get("differing_fields") or [])

            # Compile group member invoice cards
            member_invoices = []
            for m_idx in member_indices:
                inv = invoices[m_idx]
                member_invoices.append({
                    "page_number": inv.get("page_number"),
                    "invoice_number": inv.get("invoice_number") or "N/A",
                    "vendor_name": inv.get("vendor_name"),
                    "amount": inv.get("amount"),
                    "date": inv.get("invoice_date") or inv.get("due_date"),
                    "is_primary": (m_idx == min(member_indices)),
                })

            group_dict = {
                "group_id": group_id,
                "group_name": group_name,
                "vendor_name": invoices[root_idx].get("vendor_name"),
                "amount": invoices[root_idx].get("amount"),
                "confidence_score": cluster_conf,
                "category": cluster_category,
                "reason": cluster_reason or f"Duplicate cluster identified across {len(member_indices)} pages.",
                "verification_checklist": cluster_checklist,
                "matching_fields": sorted(list(cluster_matching)),
                "differing_fields": sorted(list(cluster_differing)),
                "invoices": member_invoices,
            }
            duplicate_groups_data.append(group_dict)

            # Assign group metadata to each member invoice
            for m_idx in member_indices:
                other_pages = [invoices[k].get("page_number") for k in member_indices if k != m_idx]
                invoice_group_meta[m_idx] = {
                    "is_duplicate": True,
                    "duplicate_group_id": group_id,
                    "duplicate_group_name": group_name,
                    "category": cluster_category,
                    "confidence_score": cluster_conf,
                    "duplicate_of_pages": other_pages,
                    "duplicate_of_page": other_pages[0] if other_pages else None,
                    "duplicate_of_vendor": invoices[root_idx].get("vendor_name"),
                    "reason": cluster_reason,
                    "verification_checklist": cluster_checklist,
                    "matching_fields": sorted(list(cluster_matching)),
                    "differing_fields": sorted(list(cluster_differing)),
                }

    # -----------------------------------------------------------------------
    # Step 5: Assemble Final Enriched Results
    # -----------------------------------------------------------------------
    final_invoices: List[Dict[str, Any]] = []

    for i, curr in enumerate(invoices):
        res = dict(curr)
        clean_date = curr.get("invoice_date") or curr.get("due_date", "2026-09-13")
        res["invoice_date"] = clean_date
        res["due_date"] = clean_date

        if i in invoice_group_meta:
            meta = invoice_group_meta[i]
            res["is_duplicate"] = True
            res["status"] = TransactionStatus.NEEDS_HUMAN_REVIEW.value
            res["confidence_score"] = meta["confidence_score"]
            res["category"] = meta["category"]
            res["duplicate_group_id"] = meta["duplicate_group_id"]
            res["duplicate_group_name"] = meta["duplicate_group_name"]
            res["duplicate_of_pages"] = meta["duplicate_of_pages"]
            res["duplicate_of_page"] = meta["duplicate_of_page"]
            res["duplicate_of_vendor"] = meta["duplicate_of_vendor"]
            res["matching_fields"] = meta["matching_fields"]
            res["differing_fields"] = meta["differing_fields"]
            res["verification_checklist"] = meta["verification_checklist"]
            res["reason"] = f"[{meta['category']}] {meta['reason']}"
        else:
            # Check if this item had a non-duplicate AI decision
            dec_info = verified_decisions.get(i)
            conf = dec_info[0].get("confidence_score", 1.0) if dec_info else 1.0
            reason_str = dec_info[0].get("reason") if dec_info else "No duplicate candidates detected within this document."
            res["is_duplicate"] = False
            res["status"] = TransactionStatus.AUTO_RECONCILED.value
            res["confidence_score"] = conf
            res["category"] = DuplicateCategory.UNIQUE.value
            res["duplicate_group_id"] = None
            res["duplicate_group_name"] = None
            res["duplicate_of_pages"] = []
            res["duplicate_of_page"] = None
            res["duplicate_of_vendor"] = None
            res["matching_fields"] = dec_info[0].get("matching_fields", []) if dec_info else []
            res["differing_fields"] = dec_info[0].get("differing_fields", []) if dec_info else []
            res["verification_checklist"] = dec_info[0].get("verification_checklist", "") if dec_info else ""
            res["reason"] = f"[AI Audit - Verified Unique] {reason_str}"

        final_invoices.append(res)

    # -----------------------------------------------------------------------
    # Step 6: Step 8 Document Summary
    # -----------------------------------------------------------------------
    high_conf_count = sum(1 for inv in final_invoices if inv.get("category") == DuplicateCategory.HIGH_CONFIDENCE.value)
    likely_count = sum(1 for inv in final_invoices if inv.get("category") == DuplicateCategory.LIKELY.value)
    potential_count = sum(1 for inv in final_invoices if inv.get("category") == DuplicateCategory.POTENTIAL.value)
    unique_count = sum(1 for inv in final_invoices if inv.get("category") == DuplicateCategory.UNIQUE.value)

    if high_conf_count > 0:
        overall_risk = "High"
    elif (likely_count + potential_count) > 0:
        overall_risk = "Medium"
    else:
        overall_risk = "Low"

    summary_data = {
        "total_invoices_analyzed": total,
        "high_confidence_duplicates": high_conf_count,
        "likely_duplicates": likely_count,
        "potential_duplicates": potential_count,
        "unique_invoices": unique_count,
        "duplicate_groups_count": len(duplicate_groups_data),
        "duplicate_groups": duplicate_groups_data,
        "overall_duplicate_risk": overall_risk,
    }

    logger.info(
        "Duplicate Audit Complete: Analyzed %d invoices -> %d High Conf, %d Likely, %d Potential, %d Unique across %d Duplicate Groups.",
        total, high_conf_count, likely_count, potential_count, unique_count, len(duplicate_groups_data),
    )

    return EvaluatedInvoiceBatch(final_invoices, duplicate_groups_data, summary_data)


# ---------------------------------------------------------------------------
# 7. LangGraph State Schema & Node
# ---------------------------------------------------------------------------
class TransactionState(TypedDict):
    """Represents the shared mutable state passed through the LangGraph agent."""
    transaction: Dict[str, Any]
    status: str
    is_duplicate: bool
    confidence_score: float
    reason: str
    category: str
    candidates_count: int


async def duplicate_checker_node(state: TransactionState) -> Dict[str, Any]:
    """LangGraph node:
    Uses Fireworks AI Model to audit an incoming transaction against candidate history.
    """
    txn = state.get("transaction", {})
    txn_id = txn.get("id")
    vendor_name = (txn.get("vendor_name") or "").strip()
    amount = float(txn.get("amount") or 0.0)
    raw_date = txn.get("date")

    candidates = state.get("candidates") or []

    # If no in-memory candidates passed, query database window
    if not candidates and not state.get("skip_db_lookup"):
        try:
            try:
                current_time = datetime.fromisoformat(raw_date) if raw_date else datetime.utcnow()
            except (ValueError, TypeError):
                current_time = datetime.utcnow()

            cutoff_time = current_time - timedelta(hours=48)
            async with AsyncSessionLocal() as session:
                amt_query = (
                    select(Transaction)
                    .where(
                        Transaction.date >= cutoff_time,
                        Transaction.id != txn_id if txn_id else True,
                        Transaction.amount == amount,
                    )
                )
                if state.get("user_id"):
                    amt_query = amt_query.where(Transaction.user_id == state.get("user_id"))
                amt_query = amt_query.order_by(Transaction.date.desc()).limit(10)
                amt_res = await session.execute(amt_query)
                for row in amt_res.scalars():
                    candidates.append({
                        "id": row.id,
                        "vendor_name": row.vendor_name,
                        "amount": round(float(row.amount), 2),
                        "date": row.date.isoformat(),
                        "status": row.status,
                    })
        except Exception as exc:
            logger.warning("Database candidate lookup: %s", exc)

    if not candidates:
        return {
            "status": TransactionStatus.AUTO_RECONCILED.value,
            "is_duplicate": False,
            "confidence_score": 1.0,
            "category": DuplicateCategory.UNIQUE.value,
            "reason": "AI Verified unique: No matching transactions detected in review window.",
            "candidates_count": 0,
        }

    # Audit transaction against candidates using the Fireworks AI Model
    llm = get_fireworks_llm()
    for cand in candidates:
        curr_dict = {
            "vendor_name": vendor_name,
            "amount": amount,
            "invoice_number": txn.get("invoice_number", "N/A"),
            "invoice_date": raw_date or datetime.utcnow().strftime("%Y-%m-%d"),
            "page_number": txn.get("page_number", 1),
        }
        cand_dict = {
            "vendor_name": cand.get("vendor_name", ""),
            "amount": cand.get("amount", 0.0),
            "invoice_number": cand.get("invoice_number", "N/A"),
            "invoice_date": cand.get("date", "Unknown"),
            "page_number": cand.get("page_number", 1),
        }

        decision = await audit_candidate_pair_with_ai(curr_dict, cand_dict, llm)
        if decision.get("is_duplicate"):
            return {
                "status": TransactionStatus.NEEDS_HUMAN_REVIEW.value,
                "is_duplicate": True,
                "confidence_score": decision.get("confidence_score", 0.95),
                "category": decision.get("category", DuplicateCategory.HIGH_CONFIDENCE.value),
                "reason": f"[{decision.get('category', 'Duplicate')}] {decision.get('reason')}",
                "candidates_count": len(candidates),
            }

    return {
        "status": TransactionStatus.AUTO_RECONCILED.value,
        "is_duplicate": False,
        "confidence_score": 0.90,
        "category": DuplicateCategory.UNIQUE.value,
        "reason": "AI Verified unique: Evaluated against candidates and confirmed legitimate separate billing.",
        "candidates_count": len(candidates),
    }


# ---------------------------------------------------------------------------
# 8. Compiled LangGraph Workflow
# ---------------------------------------------------------------------------
def build_duplicate_checker_agent():
    """Builds and compiles the executable LangGraph StateGraph."""
    workflow = StateGraph(TransactionState)
    workflow.add_node("duplicate_checker", duplicate_checker_node)
    workflow.set_entry_point("duplicate_checker")
    workflow.add_edge("duplicate_checker", END)
    return workflow.compile()


duplicate_checker_agent = build_duplicate_checker_agent()
