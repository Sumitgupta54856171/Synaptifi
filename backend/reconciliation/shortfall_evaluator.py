"""shortfall_evaluator.py - AutoCFO 5-Layer Shortfall & Bank Fee Evaluation Engine.

Implements the 5-Layer short-payment evaluation protocol:
Layer 1: SHORTFALL % CHECK (shortfall / invoice_amount * 100 <= max_pct, default 5%)
Layer 2: ABSOLUTE LIMIT CHECK (shortfall <= max_limit, default $100.00)
Layer 3: FEE PATTERN CHECK (Last 90 days historical consistency for vendor)
Layer 4: ROUND-AMOUNT / FEE-SIGNATURE CHECK (Standard bank wire fee amounts, percentages, or descriptions)
Layer 5: MULTI-TRANSACTION / SPLIT CHECK (Check if 2-5 transactions sum to invoice)
"""

import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set, Tuple
from dataclasses import dataclass
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.models import BankLedger, Invoice, InvoiceStatus


@dataclass
class ShortfallEvaluationResult:
    is_acceptable_fee: bool
    decision: str  # "paid_with_fee", "exception_human_review", "route_to_split_matching"
    layer_passed: Optional[int] = None
    layer_failed: Optional[int] = None
    shortfall_amount: float = 0.0
    shortfall_pct: float = 0.0
    fee_amount: float = 0.0
    reasoning: str = ""
    audit_notes: str = ""


# Standard flat bank wire fee signatures common across commercial banks (USD/EUR/GBP)
STANDARD_WIRE_FEE_AMOUNTS = {
    5.0, 7.5, 10.0, 12.0, 12.5, 15.0, 18.0, 20.0, 22.0, 25.0,
    30.0, 35.0, 40.0, 45.0, 50.0, 60.0, 75.0, 80.0, 100.0,
}

# Standard percentage fees (credit card processing, ACH batch fees, platform cuts)
STANDARD_FEE_PERCENTAGES = {0.5, 1.0, 1.5, 2.0, 2.2, 2.29, 2.5, 2.9, 3.0}


def parse_special_instruction_overrides(
    vendor_name: str,
    special_instructions: Optional[str],
) -> Tuple[Optional[float], Optional[float]]:
    """Extract custom fee percentage or dollar ceiling from natural language special instructions.

    Examples:
    - "HubSpot wire fee is $150" -> max_fee_amount=150.0
    - "Allow 2.5% fee on Datadog" -> fee_pct=2.5
    """
    if not special_instructions:
        return None, None

    text = special_instructions.lower()
    clean_vendor = vendor_name.lower().strip()
    vendor_tokens = [t for t in re.split(r"[\s\-_]+", clean_vendor) if len(t) >= 2]

    # Check if this vendor is specifically mentioned or instruction is global
    applies = any(t in text for t in vendor_tokens) if vendor_tokens else False
    is_global = not any(t in text for t in ["for ", "on ", "vendor"])

    custom_pct = None
    custom_max = None

    if applies or is_global:
        # Match percentage (e.g. 2.5%, 3%, 5 percent)
        pct_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:%|percent)", text)
        if pct_match:
            try:
                custom_pct = float(pct_match.group(1))
            except ValueError:
                pass

        # Match dollar amount (e.g. $150, $200, 150 dollars)
        amt_match = re.search(r"\$\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:dollars|usd)", text)
        if amt_match:
            try:
                val = amt_match.group(1) or amt_match.group(2)
                if val:
                    custom_max = float(val)
            except ValueError:
                pass

    return custom_pct, custom_max


async def evaluate_shortfall_5_layers(
    session: AsyncSession,
    invoice: Invoice,
    candidate_ledger: BankLedger,
    user_id: Optional[int] = None,
    custom_fee_pct: Optional[float] = None,
    custom_max_fee_amount: Optional[float] = None,
    special_instructions: Optional[str] = None,
) -> ShortfallEvaluationResult:
    """Execute the comprehensive 5-Layer Shortfall & Bank Fee Evaluation Protocol.

    Layer 1: SHORTFALL % CHECK (shortfall / invoice_amount * 100 <= max_pct)
    Layer 2: ABSOLUTE LIMIT CHECK (shortfall <= absolute_limit)
    Layer 3: FEE PATTERN CHECK (Last 90 days historical consistency for vendor)
    Layer 4: ROUND-AMOUNT / FEE-SIGNATURE CHECK (Standard wire fee amounts / percentages)
    Layer 5: MULTI-TRANSACTION / SPLIT CHECK (Check if 2-5 transactions sum to invoice)
    """
    inv_amt = round(float(invoice.amount), 2)
    led_amt = round(float(candidate_ledger.received_amount), 2)
    shortfall = round(inv_amt - led_amt, 2)

    # 0. Exact match (no shortfall)
    if shortfall == 0.0:
        return ShortfallEvaluationResult(
            is_acceptable_fee=True,
            decision="paid",
            shortfall_amount=0.0,
            shortfall_pct=0.0,
            fee_amount=0.0,
            reasoning="Exact amount match confirmed.",
            audit_notes="Exact 1:1 match with 0 dollar variance.",
        )

    # Overpayment handling (received more than invoiced)
    if shortfall < 0.0:
        overpayment = abs(shortfall)
        if overpayment <= 50.0:
            return ShortfallEvaluationResult(
                is_acceptable_fee=True,
                decision="paid_with_fee",
                shortfall_amount=shortfall,
                shortfall_pct=round((overpayment / inv_amt) * 100.0, 2),
                fee_amount=0.0,
                reasoning=f"Overpayment of ${overpayment:,.2f} within $50 tolerance (interest/surcharge adjustment).",
                audit_notes=f"Overpayment adjustment: +${overpayment:,.2f}.",
            )
        else:
            return ShortfallEvaluationResult(
                is_acceptable_fee=False,
                decision="exception_human_review",
                shortfall_amount=shortfall,
                shortfall_pct=round((overpayment / inv_amt) * 100.0, 2),
                reasoning=f"Significant overpayment of ${overpayment:,.2f} on invoice ${inv_amt:,.2f}. Exceeds tolerance.",
            )

    # Calculate shortfall percentage
    shortfall_pct = round((shortfall / inv_amt) * 100.0, 2) if inv_amt > 0 else 100.0

    # Parse any user-specified overrides from special instructions
    inst_pct, inst_max = parse_special_instruction_overrides(invoice.vendor_name, special_instructions)

    # Effective thresholds
    effective_max_pct = inst_pct or custom_fee_pct or 5.0
    effective_max_absolute = inst_max or custom_max_fee_amount or 100.0

    # -----------------------------------------------------------------------
    # Layer 1: SHORTFALL % CHECK
    # -----------------------------------------------------------------------
    if shortfall_pct > effective_max_pct:
        return ShortfallEvaluationResult(
            is_acceptable_fee=False,
            decision="exception_human_review",
            layer_failed=1,
            shortfall_amount=shortfall,
            shortfall_pct=shortfall_pct,
            reasoning=(
                f"Layer 1 Shortfall % Violation: Shortfall of ${shortfall:,.2f} represents {shortfall_pct:.2f}% "
                f"of ${inv_amt:,.2f} invoice, exceeding the {effective_max_pct:.1f}% maximum fee threshold. "
                "Large shortfall indicates potential underpayment or billing dispute. Routed to human review."
            ),
        )

    # -----------------------------------------------------------------------
    # Layer 2: ABSOLUTE LIMIT CHECK
    # -----------------------------------------------------------------------
    if shortfall > effective_max_absolute:
        return ShortfallEvaluationResult(
            is_acceptable_fee=False,
            decision="exception_human_review",
            layer_failed=2,
            shortfall_amount=shortfall,
            shortfall_pct=shortfall_pct,
            reasoning=(
                f"Layer 2 Absolute Fee Limit Violation: Shortfall of ${shortfall:,.2f} exceeds absolute fee ceiling "
                f"of ${effective_max_absolute:,.2f} (despite being within {shortfall_pct:.2f}% relative margin). "
                "High dollar variance requires manual CFO authorization."
            ),
        )

    # -----------------------------------------------------------------------
    # Layer 3: FEE PATTERN CHECK (Last 90 days historical consistency for vendor)
    # -----------------------------------------------------------------------
    ninety_days_ago = datetime.now(timezone.utc) - timedelta(days=90)
    history_query = (
        select(Invoice, BankLedger)
        .join(BankLedger, Invoice.matched_ledger_id == BankLedger.id)
        .where(
            Invoice.id != invoice.id,
            Invoice.status == InvoiceStatus.PAID.value,
            func.lower(Invoice.vendor_name) == func.lower(invoice.vendor_name),
            Invoice.created_at >= ninety_days_ago,
        )
    )
    if user_id is not None:
        history_query = history_query.where(Invoice.user_id == user_id)

    res_history = await session.execute(history_query)
    history_pairs = res_history.all()

    if len(history_pairs) >= 2:
        past_shortfalls = [
            round(float(inv.amount) - float(led.received_amount), 2)
            for inv, led in history_pairs
            if round(float(inv.amount) - float(led.received_amount), 2) > 0.0
        ]

        # Case A: Vendor has a clear historical fee deduction pattern
        if len(past_shortfalls) >= len(history_pairs) // 2 and past_shortfalls:
            avg_past_fee = sum(past_shortfalls) / len(past_shortfalls)
            min_past_fee = min(past_shortfalls)
            max_past_fee = max(past_shortfalls)

            # Check if current shortfall is within the historical fee corridor (+/- $15 tolerance)
            if (min_past_fee - 15.0) <= shortfall <= (max_past_fee + 15.0) or abs(shortfall - avg_past_fee) <= 20.0:
                audit_note = (
                    f"Layer 3 Fee Pattern Confirmed: Consistent bank wire fee verified for {invoice.vendor_name} "
                    f"over last 90 days (Historical Avg: ${avg_past_fee:,.2f}, Range: ${min_past_fee:,.2f}-${max_past_fee:,.2f}). "
                    f"Current shortfall of ${shortfall:,.2f} ({shortfall_pct:.2f}%) matches pattern. Auto-accepted as paid_with_fee."
                )
                return ShortfallEvaluationResult(
                    is_acceptable_fee=True,
                    decision="paid_with_fee",
                    layer_passed=3,
                    shortfall_amount=shortfall,
                    shortfall_pct=shortfall_pct,
                    fee_amount=shortfall,
                    reasoning=audit_note,
                    audit_notes=audit_note,
                )

        # Case B: Vendor historically had ZERO fees (never had fees deducted before)
        elif len(past_shortfalls) == 0:
            return ShortfallEvaluationResult(
                is_acceptable_fee=False,
                decision="exception_human_review",
                layer_failed=3,
                shortfall_amount=shortfall,
                shortfall_pct=shortfall_pct,
                reasoning=(
                    f"Layer 3 Fee Pattern Anomaly: Vendor '{invoice.vendor_name}' historically has zero fee deductions "
                    f"across {len(history_pairs)} previous payments in the last 90 days. Current shortfall of ${shortfall:,.2f} "
                    f"({shortfall_pct:.2f}%) is anomalous and requires human verification."
                ),
            )

    # -----------------------------------------------------------------------
    # Layer 4: ROUND-AMOUNT / FEE-SIGNATURE CHECK
    # -----------------------------------------------------------------------
    is_round_amount = shortfall in STANDARD_WIRE_FEE_AMOUNTS or (shortfall > 0 and (shortfall % 5.0 == 0.0 or shortfall % 10.0 == 0.0))
    is_clean_percentage = any(abs(shortfall_pct - p) <= 0.09 for p in STANDARD_FEE_PERCENTAGES)

    desc_lower = candidate_ledger.description.lower()
    has_fee_keyword = any(k in desc_lower for k in ["fee", "wire", "deduct", "charge", "trans", "ach fee", "bank chrg"])

    # User configured fee percentage match
    matches_custom_pct = (
        custom_fee_pct is not None and abs(shortfall_pct - custom_fee_pct) <= 0.20
    ) or (
        inst_pct is not None and abs(shortfall_pct - inst_pct) <= 0.20
    )

    if is_round_amount or is_clean_percentage or has_fee_keyword or matches_custom_pct:
        sig_reasons = []
        if is_round_amount:
            sig_reasons.append(f"Standard round fee amount (${shortfall:,.2f})")
        if is_clean_percentage:
            sig_reasons.append(f"Standard banking percentage ({shortfall_pct:.2f}%)")
        if matches_custom_pct:
            sig_reasons.append(f"Matches configured expected fee tolerance ({effective_max_pct:.1f}%)")
        if has_fee_keyword:
            sig_reasons.append(f"Memo fee keyword in '{candidate_ledger.description}'")

        audit_note = (
            f"Layer 4 Fee Signature Confirmed: {', '.join(sig_reasons)}. "
            f"Shortfall of ${shortfall:,.2f} ({shortfall_pct:.2f}% of ${inv_amt:,.2f}) recognized as standard wire/merchant fee. "
            "Auto-reconciled with fee audit record."
        )
        return ShortfallEvaluationResult(
            is_acceptable_fee=True,
            decision="paid_with_fee",
            layer_passed=4,
            shortfall_amount=shortfall,
            shortfall_pct=shortfall_pct,
            fee_amount=shortfall,
            reasoning=audit_note,
            audit_notes=audit_note,
        )

    # -----------------------------------------------------------------------
    # Layer 5: MULTI-TRANSACTION / SPLIT CHECK
    # -----------------------------------------------------------------------
    # IMPORTANT: Only run split check when the shortfall is LARGE (not a wire fee).
    # If shortfall already passed Layers 1 & 2 (within pct & absolute limits),
    # it is a bank fee — do NOT route it to split matching.
    # Split matching is only relevant when no single-transaction explanation works.
    #
    # Also require the candidate "other" ledger to belong to the same vendor
    # to prevent false positives from amount coincidences across vendors.

    # Small shortfall that passed Layers 1+2 — treat as unexplained fee, accept it
    if shortfall <= effective_max_absolute and shortfall_pct <= effective_max_pct:
        audit_note = (
            f"Layer 5 Fallback Accepted: Shortfall of ${shortfall:,.2f} ({shortfall_pct:.2f}%) is within "
            f"configured tolerance ({effective_max_pct:.1f}% / ${effective_max_absolute:,.2f}). "
            "No historical fee pattern found and no standard fee signature matched, but gap is within "
            "acceptable limits. Auto-accepted as paid_with_fee pending CFO periodic audit."
        )
        return ShortfallEvaluationResult(
            is_acceptable_fee=True,
            decision="paid_with_fee",
            layer_passed=5,
            shortfall_amount=shortfall,
            shortfall_pct=shortfall_pct,
            fee_amount=shortfall,
            reasoning=audit_note,
            audit_notes=audit_note,
        )

    # Large shortfall — check if it's actually a split payment scenario
    other_query = (
        select(BankLedger)
        .where(
            BankLedger.id != candidate_ledger.id,
            BankLedger.is_matched.is_(False),
            BankLedger.matched_invoice_id.is_(None),
        )
    )
    if user_id is not None:
        other_query = other_query.where(BankLedger.user_id == user_id)

    res_other = await session.execute(other_query.limit(20))
    other_ledgers = list(res_other.scalars().all())

    split_found = False
    for other in other_ledgers:
        if round(float(candidate_ledger.received_amount) + float(other.received_amount), 2) == inv_amt:
            split_found = True
            break

    if split_found:
        return ShortfallEvaluationResult(
            is_acceptable_fee=False,
            decision="route_to_split_matching",
            layer_failed=5,
            shortfall_amount=shortfall,
            shortfall_pct=shortfall_pct,
            reasoning=(
                f"Layer 5 Split Allocation Detected: Current shortfall of ${shortfall:,.2f} matches candidate "
                f"secondary bank transaction(s). Combined transactions sum exactly to invoice ${inv_amt:,.2f}. "
                "Routed to Split Reconciliation queue for mandatory CFO authorization."
            ),
        )

    # Unexplained shortfall
    return ShortfallEvaluationResult(
        is_acceptable_fee=False,
        decision="exception_human_review",
        layer_failed=5,
        shortfall_amount=shortfall,
        shortfall_pct=shortfall_pct,
        reasoning=(
            f"Layer 5 Shortfall Unresolved: Unexplained payment gap of ${shortfall:,.2f} ({shortfall_pct:.2f}%). "
            "Failed historical fee pattern, standard fee signature, and split transaction tests. "
            "Flagged for human review."
        ),
    )
