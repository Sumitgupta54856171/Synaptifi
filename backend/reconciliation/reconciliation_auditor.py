"""Autonomous Office of the CFO - Reconciliation Auditor & Duplicate Resolver.

Provides deep audit capabilities to verify invoice sums vs transaction sums, detect duplicate
transaction mappings across invoices, and automatically resolve conflicts in compliance with
the 5-Layer Shortfall and Anti-Duplicate Match protocols.
"""

import json
import logging
from typing import Any, Dict, List, Optional, Set
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.reconciliation import PaymentAllocation
from backend.db.models import BankLedger, Invoice, InvoiceStatus

logger = logging.getLogger("autocfo.reconciliation_auditor")


def extract_all_linked_ledger_ids(inv: Invoice) -> List[int]:
    """Extract all linked bank ledger IDs from both matched_ledger_id and matched_ledger_ids."""
    ids: Set[int] = set()
    if inv.matched_ledger_id is not None:
        ids.add(inv.matched_ledger_id)
    if inv.matched_ledger_ids:
        try:
            parsed = json.loads(inv.matched_ledger_ids)
            if isinstance(parsed, list):
                for x in parsed:
                    if isinstance(x, int):
                        ids.add(x)
                    elif isinstance(x, str) and x.isdigit():
                        ids.add(int(x))
            elif isinstance(parsed, dict) and "combinations" in parsed:
                pass
        except Exception:
            for part in inv.matched_ledger_ids.split(","):
                part = part.strip()
                if part.isdigit():
                    ids.add(int(part))
    return sorted(list(ids))



async def audit_user_reconciliation(
    session: AsyncSession,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Inspect all invoices and bank ledger entries for tenancy-scoped user to detect duplicate

    transaction reuse, calculate net balance gaps, and generate actionable recommendations.
    """
    # 1. Fetch all invoices
    inv_query = select(Invoice)
    if user_id is not None:
        inv_query = inv_query.where(Invoice.user_id == user_id, Invoice.company_id == company_id)
    inv_query = inv_query.order_by(Invoice.id.asc())
    inv_res = await session.execute(inv_query)
    invoices = inv_res.scalars().all()

    # 2. Fetch all bank ledger records
    led_query = select(BankLedger)
    if user_id is not None:
        led_query = led_query.where(BankLedger.user_id == user_id, BankLedger.company_id == company_id)
    led_query = led_query.order_by(BankLedger.id.asc())
    led_res = await session.execute(led_query)
    ledgers = led_res.scalars().all()

    ledger_map = {ledger.id: ledger for ledger in ledgers}

    # 3. Detect duplicate mappings: which ledger IDs are pointed to by more than 1 invoice?
    ledger_to_invoices: Dict[int, List[Invoice]] = {}
    for inv in invoices:
        if inv.status in (InvoiceStatus.PAID.value, InvoiceStatus.PARTIAL_PAYMENT.value):
            for lid in extract_all_linked_ledger_ids(inv):
                ledger_to_invoices.setdefault(lid, []).append(inv)

    # A shared deposit is legitimate only when every invoice has an allocation
    # and their exact sum exhausts the receipt.
    allocations = {}
    fees = 0
    rows = await session.scalars(select(PaymentAllocation).where(
        PaymentAllocation.ledger_id.in_(ledger_map)))
    for row in rows:
        if ledger_map[row.ledger_id].is_matched and any(
            i.id == row.invoice_id and i.status == InvoiceStatus.PAID.value
            for i in ledger_to_invoices.get(row.ledger_id, [])
        ):
            fees += row.fee_cents
        if not row.phase.endswith("_combined"):
            continue
        allocations.setdefault(row.ledger_id, {})[row.invoice_id] = row.amount_cents
    duplicate_matches: List[Dict[str, Any]] = []
    for lid, matched_invs in ledger_to_invoices.items():
        if len(matched_invs) > 1:
            led = ledger_map.get(lid)
            parts = allocations.get(lid, {})
            if (led and led.is_matched and set(parts) == {i.id for i in matched_invs}
                    and all(parts[i.id] == round(i.amount * 100) for i in matched_invs)
                    and sum(parts.values()) == round(led.received_amount * 100)):
                continue
            duplicate_matches.append({
                "ledger_id": lid,
                "ledger_reference": led.reference_id if led else None,
                "ledger_amount": round(float(led.received_amount), 2) if led else 0.0,
                "ledger_description": led.description if led else "Unknown Transaction",
                "matched_invoice_ids": [i.id for i in matched_invs],
                "matched_invoices": [
                    {
                        "id": i.id,
                        "invoice_number": i.invoice_number,
                        "vendor_name": i.vendor_name,
                        "amount": round(float(i.amount), 2),
                        "status": i.status,
                    }
                    for i in matched_invs
                ],
            })

    # 4. Compute financial balance metrics
    total_inv_count = len(invoices)
    total_inv_amount = round(sum(float(i.amount) for i in invoices), 2)

    total_led_count = len(ledgers)
    total_led_amount = round(sum(float(l.received_amount) for l in ledgers), 2)

    paid_invoices = [i for i in invoices if i.status == InvoiceStatus.PAID.value]
    total_paid_amount = round(sum(float(i.amount) for i in paid_invoices), 2)

    matched_ledgers = [l for l in ledgers if l.is_matched]
    total_matched_amount = round(sum(float(l.received_amount) for l in matched_ledgers), 2)

    partial_received = round(sum(float(row.received_amount) for row in matched_ledgers
        if any(inv.id == row.matched_invoice_id and inv.status == InvoiceStatus.PARTIAL_PAYMENT.value
               for inv in ledger_to_invoices.get(row.id, []))), 2)
    paid_vs_matched_diff = round(total_paid_amount + partial_received - fees / 100 - total_matched_amount, 2)

    duplicate_count = len(duplicate_matches)
    is_clean = (duplicate_count == 0) and (abs(paid_vs_matched_diff) < 0.01)

    # 5. Formulate human & system recommendations
    recommendations: List[str] = []
    if duplicate_count > 0:
        recommendations.append(
            f"🚨 Critical: {duplicate_count} duplicate match(es) detected. A single bank transaction is mapped to multiple invoices. Run 'Auto-Resolve Duplicates' to preserve the primary match and isolate the remainder for review."
        )
    if abs(paid_vs_matched_diff) >= 0.01:
        if paid_vs_matched_diff > 0:
            recommendations.append(
                f"⚠️ Unbalanced Gap: Paid invoices exceed matched bank deposits by ${paid_vs_matched_diff:,.2f}. Verify bank feed for missing receipts or multi-split deposits."
            )
        else:
            recommendations.append(
                f"ℹ️ Bank Excess: Matched bank deposits exceed paid invoices by ${abs(paid_vs_matched_diff):,.2f}."
            )

    if is_clean:
        status_str = "clean"
        recommendations.append("✅ All invoices and bank transactions are in balance with 0 duplicate mappings.")
    elif duplicate_count > 0:
        status_str = "duplicate_detected"
    else:
        status_str = "discrepancy_detected"

    return {
        "status": status_str,
        "is_clean": is_clean,
        "duplicate_count": duplicate_count,
        "total_invoices_count": total_inv_count,
        "total_invoices_amount": total_inv_amount,
        "total_transactions_count": total_led_count,
        "total_transactions_amount": total_led_amount,
        "total_paid_invoices_amount": total_paid_amount,
        "total_matched_transactions_amount": total_matched_amount,
        "total_partial_received": partial_received,
        "total_approved_fees": fees / 100,
        "paid_vs_matched_difference": paid_vs_matched_diff,
        "duplicate_matches": duplicate_matches,
        "recommendations": recommendations,
    }


async def resolve_duplicate_matches_for_user(
    session: AsyncSession,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Automatically resolve any duplicate matched transactions for a user.

    Identifies the best rightful match based on invoice reference matching in transaction memo,
    or chronologically earliest match. Keeps primary match intact, unlinks duplicates and marks them
    as 'exception_human_review'.
    """
    # Fetch current audit to find duplicates
    audit_pre = await audit_user_reconciliation(session, user_id, company_id)
    duplicates = audit_pre["duplicate_matches"]

    if not duplicates:
        return {
            "status": "already_clean",
            "resolved_count": 0,
            "details": [],
            "updated_audit": audit_pre,
        }

    resolution_details: List[Dict[str, Any]] = []

    for dup in duplicates:
        ledger_id = dup["ledger_id"]
        ledger = await session.get(BankLedger, ledger_id)
        if not ledger:
            continue

        matched_inv_ids = dup["matched_invoice_ids"]
        invoices: List[Invoice] = []
        for inv_id in matched_inv_ids:
            inv = await session.get(Invoice, inv_id)
            if inv:
                invoices.append(inv)

        if len(invoices) <= 1:
            continue

        desc_lower = ledger.description.lower()
        ref_lower = (ledger.reference_id or "").lower()

        # Determine rightful primary match:
        # Priority 1: ledger.matched_invoice_id already points to this invoice
        primary_inv = None
        for inv in invoices:
            if ledger.matched_invoice_id == inv.id:
                primary_inv = inv
                break

        # Priority 2: Exact or partial invoice number match in memo or reference
        if not primary_inv:
            for inv in invoices:
                inv_num_clean = (inv.invoice_number or "").lower().replace("-", "").strip()
                if inv_num_clean and (inv_num_clean in desc_lower.replace("-", "") or inv_num_clean in ref_lower.replace("-", "")):
                    primary_inv = inv
                    break

        # Priority 3: Invoice with earliest creation / match date
        if not primary_inv:
            invoices_sorted = sorted(invoices, key=lambda x: x.id)
            primary_inv = invoices_sorted[0]

        # Retain ledger on primary invoice
        ledger.is_matched = True
        ledger.matched_invoice_id = primary_inv.id
        p_lids = extract_all_linked_ledger_ids(primary_inv)
        if ledger.id not in p_lids:
            p_lids.append(ledger.id)
        primary_inv.matched_ledger_ids = json.dumps(p_lids)
        if not primary_inv.matched_ledger_id:
            primary_inv.matched_ledger_id = ledger.id

        unlinked_invoices = []
        for inv in invoices:
            if inv.id != primary_inv.id:
                c_lids = [x for x in extract_all_linked_ledger_ids(inv) if x != ledger.id]
                inv.matched_ledger_ids = json.dumps(c_lids) if c_lids else None
                if inv.matched_ledger_id == ledger.id:
                    inv.matched_ledger_id = c_lids[0] if c_lids else None

                rem_sum = 0.0
                if c_lids:
                    l_res = await session.execute(select(func.coalesce(func.sum(BankLedger.received_amount), 0.0)).where(BankLedger.id.in_(c_lids)))
                    rem_sum = float(l_res.scalar_one() or 0.0)

                shortfall = round(float(inv.amount) - rem_sum, 2)
                shortfall_pct = round((shortfall / float(inv.amount) * 100.0), 2) if float(inv.amount) > 0 else 0.0

                # Revert to EXCEPTION_HUMAN_REVIEW if remaining transactions do not cover invoice
                if shortfall > 100.0 or rem_sum <= 0 or shortfall_pct > 5.0:
                    inv.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value

                exc_note = (
                    f"Duplicate Match Exception resolved: Bank Ledger #{ledger.id} (${float(ledger.received_amount):,.2f}) "
                    f"was duplicate-mapped to both #{primary_inv.id} ({primary_inv.invoice_number or 'INV'}) and this invoice #{inv.id}. "
                    f"Primary match retained on #{primary_inv.id}. Transaction unlinked from this invoice (Remaining linked deposits: ${rem_sum:,.2f})."
                )
                inv.reasoning = exc_note
                inv.resolution_notes = f"{(inv.resolution_notes or '').strip()} {exc_note}".strip()

                unlinked_invoices.append({
                    "id": inv.id,
                    "invoice_number": inv.invoice_number,
                    "vendor_name": inv.vendor_name,
                    "amount": round(float(inv.amount), 2),
                    "action": "unlinked_and_flagged_exception",
                    "remaining_ledger_ids": c_lids,
                    "remaining_sum": rem_sum,
                    "new_status": inv.status,
                })

        resolution_details.append({
            "ledger_id": ledger.id,
            "ledger_amount": round(float(ledger.received_amount), 2),
            "primary_invoice_id": primary_inv.id,
            "primary_invoice_number": primary_inv.invoice_number,
            "unlinked_invoices": unlinked_invoices,
        })

    await session.commit()

    # Re-audit after resolution
    audit_post = await audit_user_reconciliation(session, user_id, company_id)

    return {
        "status": "resolved",
        "resolved_count": len(resolution_details),
        "details": resolution_details,
        "updated_audit": audit_post,
    }
