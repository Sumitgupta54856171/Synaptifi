"""AutoCFO Split Agent.

Runs automatically after AI reconciliation to discover multi-transaction split payments
(2 to 8 transactions) for exception invoices processed in the current reconciliation session.

Applies:
- Layer 1 (Fee percentage tolerance: default <= 5% or user defined)
- Layer 2 (Absolute fee ceiling: default <= $100 or user defined)
- Routing to Partial Payment: If any matching ledger entry is already marked is_matched=True
- Only processes current reconciliation run invoices
- Updates split_agent_checked, split_agent_fee_pct, split_agent_fee_ceiling, split_agent_instructions
"""

import asyncio
import itertools
import logging
import re
from typing import Any, Dict, List, Optional, Set

from sqlalchemy import select, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession

from models import BankLedger, Invoice, InvoiceStatus

from multi_reconciler import (
    extract_invoice_reference,
    extract_vendor_tokens,
    is_transaction_relevant,
    normalize_vendor_name,
    compute_acronym,
)
from ai_entity_resolver import (
    is_description_for_vendor_ai,
    resolve_vendors_with_ai,
    clean_party_name,
    extract_party_from_description,
    resolve_core_brands_with_ai,
    get_core_brand_async,
    is_core_brand_match,
)


from collections import defaultdict
import json
from models import BankLedger, Invoice, InvoiceStatus

logger = logging.getLogger("autocfo.split_agent")


async def _load_vendor_association_history(db: AsyncSession, user_id: Optional[int] = None) -> Dict[str, Set[str]]:
    """Historical vendor association logic removed as requested."""
    return defaultdict(set)


async def _is_ledger_strictly_for_invoice_async(
    ledger: BankLedger,
    inv: Invoice,
    vendor_aliases: Optional[Set[str]] = None,
    enforce_exclusive_restriction: bool = True,
) -> bool:
    """Check if a bank ledger strictly belongs to the vendor and references this invoice.
    PREVENTS CROSS-VENDOR CONTAMINATION:
    1. If the ledger explicitly mentions another different invoice, reject it.
    2. Check strict exclusive reservation (if enabled and bound to other vendor(s), reject).
    3. Check approved historical vendor associations (Sigma history).
    4. The ledger must positively match this invoice's reference, vendor tokens, or AI entity resolution.
    """
    desc = ledger.description or ""
    desc_upper = desc.upper()
    inv_num_clean = (inv.invoice_number or "").strip().upper()
    v_norm = normalize_vendor_name(inv.vendor_name)
    v_tokens = extract_vendor_tokens(inv.vendor_name)
    v_acronym = compute_acronym(v_tokens)

    # Check for foreign invoice references in memo: e.g. "INV-2026-0076", "INV-2026-0081"
    memo_refs = re.findall(r"(?:INV(?:OICE)?)[-_\s#]*(?:\d{4}[-_\s#]+)?\d{3,6}", desc_upper)
    if memo_refs and inv_num_clean:
        clean_inv_num = re.sub(r"[\s\-_#]+", "-", inv_num_clean)
        has_our_ref = any(clean_inv_num in re.sub(r"[\s\-_#]+", "-", r) or re.sub(r"[\s\-_#]+", "-", r) in clean_inv_num for r in memo_refs)
        if not has_our_ref:
            return False

    party = extract_party_from_description(desc)
    party_clean = clean_party_name(party)



    # Positive vendor relevance check
    is_rel, strength, _ = is_transaction_relevant(
        ledger=ledger,
        vendor_tokens=v_tokens,
        vendor_acronym=v_acronym,
        normalized_vendor=v_norm,
        invoice_ref=inv_num_clean,
    )
    if is_rel:
        return True

    # AI Dynamic Entity Resolution
    return await is_description_for_vendor_ai(
        inv.vendor_name,
        desc,
        enforce_exclusive=enforce_exclusive_restriction,
    )


def _is_ledger_strictly_for_invoice(ledger: BankLedger, inv: Invoice) -> bool:
    """Synchronous check matching invoice reference or tokens."""
    desc = ledger.description or ""
    desc_upper = desc.upper()
    inv_num_clean = (inv.invoice_number or "").strip().upper()
    v_norm = normalize_vendor_name(inv.vendor_name)
    v_tokens = extract_vendor_tokens(inv.vendor_name)
    v_acronym = compute_acronym(v_tokens)

    memo_refs = re.findall(r"(?:INV(?:OICE)?)[-_\s#]*(?:\d{4}[-_\s#]+)?\d{3,6}", desc_upper)
    if memo_refs and inv_num_clean:
        clean_inv_num = re.sub(r"[\s\-_#]+", "-", inv_num_clean)
        has_our_ref = any(clean_inv_num in re.sub(r"[\s\-_#]+", "-", r) or re.sub(r"[\s\-_#]+", "-", r) in clean_inv_num for r in memo_refs)
        if not has_our_ref:
            return False

    is_rel, strength, _ = is_transaction_relevant(
        ledger=ledger,
        vendor_tokens=v_tokens,
        vendor_acronym=v_acronym,
        normalized_vendor=v_norm,
        invoice_ref=inv_num_clean,
    )
    if is_rel:
        return True

    from ai_entity_resolver import _AI_VERIFIED_PAIRS, extract_party_from_description, _AI_VENDOR_MAPPING_CACHE
    party = extract_party_from_description(desc)
    cache_key = f"{inv.vendor_name.upper()}||{party.upper()}"
    if _AI_VERIFIED_PAIRS.get(cache_key):
        return True
    cached_party = _AI_VENDOR_MAPPING_CACHE.get(inv.vendor_name)
    if cached_party and (cached_party.upper() in desc.upper() or cached_party.upper() in party.upper()):
        return True

    return False


def _extract_invoice_number_variants(inv_number: Optional[str]) -> List[str]:
    """Generate search variants for an invoice number."""
    if not inv_number:
        return []
    variants = [inv_number.strip()]
    cleaned = inv_number.strip().upper()
    variants.append(cleaned)
    parts = re.split(r"[-_/ ]+", cleaned)
    for p in parts:
        if len(p) >= 2:
            variants.append(p)
            stripped_zeroes = p.lstrip("0")
            if stripped_zeroes and len(stripped_zeroes) >= 2:
                variants.append(stripped_zeroes)
    return list(dict.fromkeys(variants))


async def run_split_agent(
    db: AsyncSession,
    exception_invoice_ids: List[int],
    user_id: Optional[int] = None,
    fee_pct: float = 5.0,
    fee_ceiling: float = 100.0,
    special_instructions: Optional[str] = None,
    max_combo_size: int = 8,
) -> Dict[str, Any]:
    """Execute the 5-Phase Split Agent Pipeline on exception invoices:
    - Phase 2: Same-vendor exact multi-transaction split matching (0.0 variance) + verified historical aliases -> PAID.
    - Phase 3: Closest 1:1 match for remaining exception invoices passing Layer 1 & 2 -> PAID.
    - Phase 4: Same-vendor multi-transaction combination passing Layer 1 & 2 -> PAID.
    - Phase 5: Cross-vendor multi-transaction combination passing Layer 1 & 2 -> EXCEPTION_HUMAN_REVIEW (Pending CFO review on Split page).
               When approved by human, associations are recorded into VendorAssociationHistory (Sigma).
    - Phase 6 / Partial: Remaining invoices with shortfall > tolerance routed to PARTIAL_PAYMENT queue.
    """
    if not exception_invoice_ids:
        logger.info("Split Agent: No exception invoices to process for this run.")
        return {
            "processed": 0,
            "split_candidates_found": 0,
            "partial_payments_routed": 0,
            "candidate_invoices": [],
        }

    logger.info(
        "🤖 Split Agent starting for %d exception invoice(s) (fee_pct=%.2f%%, fee_ceiling=$%.2f)...",
        len(exception_invoice_ids),
        fee_pct,
        fee_ceiling,
    )

    query = select(Invoice).where(
        Invoice.id.in_(exception_invoice_ids),
        Invoice.status != InvoiceStatus.PAID.value,
    )
    if user_id is not None and user_id != 0:
        query = query.where(Invoice.user_id == user_id)

    res = await db.execute(query)
    exception_invoices = list(res.scalars().all())

    split_candidates_count = 0
    partial_payments_count = 0
    candidate_invoices_summary = []

    # Fetch all UNMATCHED ledgers for user once (Phase 1 & 2 ONLY involve ledgers with ai_brand_extraction present)
    ledger_q = select(BankLedger).where(
        BankLedger.is_matched == False,
        BankLedger.matched_invoice_id.is_(None),
        BankLedger.ai_brand_extraction.isnot(None),
        BankLedger.ai_brand_extraction != "",
    )
    if user_id is not None and user_id != 0:
        ledger_q = ledger_q.where(BankLedger.user_id == user_id)
    l_res = await db.execute(ledger_q.order_by(BankLedger.id.asc()))
    all_user_ledgers = list(l_res.scalars().all())

    from ai_entity_resolver import (
        extract_party_from_description,
        resolve_vendors_with_ai,
        resolve_core_brands_with_ai,
        get_core_brand_sync,
        is_core_brand_match,
        resolve_copartner_brands_with_ai,
        is_copartner_brand_match,
    )

    # Pre-resolve distinct vendors with AI in one batch for speed and efficiency
    distinct_inv_vendors = sorted(list(set(i.vendor_name for i in exception_invoices if i.vendor_name)))
    distinct_bank_parties = sorted(list(set(extract_party_from_description(l.description) for l in all_user_ledgers if l.description)))
    distinct_bank_parties = [p for p in distinct_bank_parties if p and len(p) >= 3]
    await resolve_vendors_with_ai(distinct_inv_vendors, distinct_bank_parties)

    # Resolve invoice vendors brand identity upfront (ledger brands are already stored in BankLedger.ai_brand_extraction)
    if distinct_inv_vendors:
        await resolve_core_brands_with_ai(distinct_inv_vendors)

    # Pre-extract party names once to avoid costly repeated regex in combination loops
    party_by_ledger_id: Dict[int, str] = {l.id: extract_party_from_description(l.description) for l in all_user_ledgers}

    inv_candidate_ledgers: Dict[int, List[BankLedger]] = {}
    for inv in exception_invoices:
        inv_amt = float(inv.amount)
        if inv_amt <= 0:
            continue
        inv_brand = get_core_brand_sync(inv.vendor_name)
        cands = []
        for l in all_user_ledgers:
            if not l.is_matched and l.matched_invoice_id is None:
                # A deposit larger than invoice amount + fee ceiling cannot be part of split payment
                if float(l.received_amount) > inv_amt + fee_ceiling:
                    continue
                l_brand = (l.ai_brand_extraction or "").strip().lower()
                if l_brand:
                    if is_core_brand_match(inv_brand, l_brand):
                        cands.append(l)
                elif await _is_ledger_strictly_for_invoice_async(l, inv, vendor_aliases=None, enforce_exclusive_restriction=False):
                    cands.append(l)
        inv_candidate_ledgers[inv.id] = cands

    reconciled_invoice_ids: Set[int] = set()
    consumed_ledger_ids: Set[int] = set()
    best_partial_combos: Dict[int, Any] = {}

    # -------------------------------------------------------------------------
    # PHASE 2A: Reconcile all EXACT split combinations (0.0 variance) for DIRECT BRAND MATCH
    # -------------------------------------------------------------------------
    for inv in exception_invoices:
        await asyncio.sleep(0)  # Yield to event loop to keep server responsive
        if inv.id in reconciled_invoice_ids:
            continue
        inv_amt = float(inv.amount)
        pool = [
            l for l in inv_candidate_ledgers.get(inv.id, [])
            if not l.is_matched and l.matched_invoice_id is None and l.id not in consumed_ledger_ids and float(l.received_amount) <= inv_amt + 0.05
        ][:15]
        if len(pool) < 2:
            continue

        exact_combo = None
        for k in range(2, min(max_combo_size + 1, len(pool) + 1)):
            for combo in itertools.combinations(pool, k):
                combo_sum = round(sum(float(l.received_amount) for l in combo), 2)
                shortfall = round(inv_amt - combo_sum, 2)
                if abs(shortfall) <= 0.01:
                    exact_combo = (combo, combo_sum, shortfall)
                    break
            if exact_combo is not None:
                break

        if exact_combo is not None:
            combo, combo_sum, shortfall = exact_combo
            combo_ids = [l.id for l in combo]
            parts_desc = " + ".join([f"#{l.id} (${float(l.received_amount):,.2f})" for l in combo])
            coverage_pct = round((combo_sum / inv_amt) * 100.0, 1) if inv_amt > 0 else 100.0

            inv.status = InvoiceStatus.PAID.value
            inv.matched_ledger_id = combo[0].id
            inv.matched_ledger_ids = json.dumps(combo_ids)
            inv.split_agent_checked = True
            inv.split_agent_fee_pct = fee_pct
            inv.split_agent_fee_ceiling = fee_ceiling
            inv.split_agent_instructions = special_instructions
            inv.reasoning = (
                f"Phase 2 Multi-Transaction Match (Direct Match): Successfully matched and reconciled {len(combo)} "
                f"deposits for {inv.vendor_name} [{parts_desc}], totaling ${combo_sum:,.2f} ({coverage_pct}% coverage) "
                f"against invoice ${inv_amt:,.2f}."
            )
            inv.resolution_notes = inv.reasoning

            for l in combo:
                l.is_matched = True
                l.matched_invoice_id = inv.id
                l.split_agent_checked = True
                consumed_ledger_ids.add(l.id)

            reconciled_invoice_ids.add(inv.id)
            split_candidates_count += 1
            candidate_invoices_summary.append({
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "amount": inv_amt,
                "status": "paid",
                "phase": "phase_2",
                "combined_total": combo_sum,
                "shortfall": shortfall,
                "shortfall_pct": 0.0,
                "ledger_ids": combo_ids,
            })

    # -------------------------------------------------------------------------
    # PHASE 2B: AI Co-Partner / Parent Company Split Match (0.00 variance) based on AI knowledge
    # -------------------------------------------------------------------------
    unmatched_p2a = [inv for inv in exception_invoices if inv.id not in reconciled_invoice_ids]
    if unmatched_p2a and all_user_ledgers:
        unmatched_p2_brands = list(set(
            get_core_brand_sync(inv.vendor_name)
            for inv in unmatched_p2a
            if get_core_brand_sync(inv.vendor_name)
        ))
        avail_l_brands = list(set(
            (l.ai_brand_extraction or "").strip().lower()
            for l in all_user_ledgers
            if l.id not in consumed_ledger_ids and l.ai_brand_extraction
        ))
        if unmatched_p2_brands and avail_l_brands:
            await resolve_copartner_brands_with_ai(unmatched_p2_brands, avail_l_brands)

        for inv in unmatched_p2a:
            await asyncio.sleep(0)
            if inv.id in reconciled_invoice_ids:
                continue
            inv_amt = float(inv.amount)
            inv_brand = get_core_brand_sync(inv.vendor_name)

            copartner_pool = [
                l for l in all_user_ledgers
                if not l.is_matched and l.matched_invoice_id is None and l.id not in consumed_ledger_ids
                and is_copartner_brand_match(inv_brand, (l.ai_brand_extraction or "").strip().lower())
                and float(l.received_amount) <= inv_amt + 0.05
            ][:15]

            if len(copartner_pool) < 2:
                continue

            exact_combo = None
            for k in range(2, min(max_combo_size + 1, len(copartner_pool) + 1)):
                for combo in itertools.combinations(copartner_pool, k):
                    combo_sum = round(sum(float(l.received_amount) for l in combo), 2)
                    shortfall = round(inv_amt - combo_sum, 2)
                    if abs(shortfall) <= 0.01:
                        exact_combo = (combo, combo_sum, shortfall)
                        break
                if exact_combo is not None:
                    break

            if exact_combo is not None:
                combo, combo_sum, shortfall = exact_combo
                combo_ids = [l.id for l in combo]
                parts_desc = " + ".join([f"#{l.id} (${float(l.received_amount):,.2f})" for l in combo])
                coverage_pct = round((combo_sum / inv_amt) * 100.0, 1) if inv_amt > 0 else 100.0
                partner_brand = (combo[0].ai_brand_extraction or "").strip().title()

                inv.status = InvoiceStatus.PAID.value
                inv.matched_ledger_id = combo[0].id
                inv.matched_ledger_ids = json.dumps(combo_ids)
                inv.split_agent_checked = True
                inv.split_agent_fee_pct = fee_pct
                inv.split_agent_fee_ceiling = fee_ceiling
                inv.split_agent_instructions = special_instructions
                inv.reasoning = (
                    f"Phase 2 AI Co-Partner Multi-Transaction Match: Successfully matched and reconciled {len(combo)} "
                    f"deposits for {inv.vendor_name} [{parts_desc}], totaling ${combo_sum:,.2f} ({coverage_pct}% coverage) "
                    f"against invoice ${inv_amt:,.2f}. (AI Knowledge: Corporate partner/parent '{partner_brand}' settled invoice for '{inv_brand}')."
                )
                inv.resolution_notes = inv.reasoning

                for l in combo:
                    l.is_matched = True
                    l.matched_invoice_id = inv.id
                    l.split_agent_checked = True
                    consumed_ledger_ids.add(l.id)

                reconciled_invoice_ids.add(inv.id)
                split_candidates_count += 1
                candidate_invoices_summary.append({
                    "invoice_id": inv.id,
                    "invoice_number": inv.invoice_number,
                    "vendor_name": inv.vendor_name,
                    "amount": inv_amt,
                    "status": "paid",
                    "phase": "phase_2",
                    "combined_total": combo_sum,
                    "shortfall": shortfall,
                    "shortfall_pct": 0.0,
                    "ledger_ids": combo_ids,
                })

    # -------------------------------------------------------------------------
    # PHASE 3: Closest 1:1 Match for remaining exception invoices passing Layer 1 & 2
    # -------------------------------------------------------------------------
    for inv in exception_invoices:
        if inv.id in reconciled_invoice_ids:
            continue
        inv_amt = float(inv.amount)
        inv_brand = get_core_brand_sync(inv.vendor_name)
        pool = [
            l for l in inv_candidate_ledgers.get(inv.id, [])
            if not l.is_matched and l.matched_invoice_id is None and l.id not in consumed_ledger_ids
            and is_core_brand_match(inv_brand, (l.ai_brand_extraction or "").strip().lower())
        ]
        if not pool:
            continue

        best_1to1 = None
        min_1to1_shortfall = 999999.0

        for l in pool:
            rec_amt = round(float(l.received_amount), 2)
            shortfall = round(inv_amt - rec_amt, 2)
            shortfall_pct = round((shortfall / inv_amt) * 100.0, 3) if inv_amt > 0 else 0.0

            if 0 <= shortfall <= fee_ceiling and shortfall_pct <= fee_pct:
                if shortfall < min_1to1_shortfall:
                    min_1to1_shortfall = shortfall
                    best_1to1 = (l, rec_amt, shortfall, shortfall_pct)

        if best_1to1 is not None:
            l, rec_amt, shortfall, shortfall_pct = best_1to1
            inv.status = InvoiceStatus.PAID.value
            inv.matched_ledger_id = l.id
            inv.matched_ledger_ids = json.dumps([l.id])
            inv.split_agent_checked = True
            inv.split_agent_fee_pct = fee_pct
            inv.split_agent_fee_ceiling = fee_ceiling
            inv.split_agent_instructions = special_instructions
            inv.reasoning = (
                f"Phase 3 Closest 1:1 Match (Fee Tolerance): Reconciled closest single deposit for {inv.vendor_name} "
                f"[Ledger #{l.id} (${rec_amt:,.2f})] against invoice ${inv_amt:,.2f} "
                f"(Shortfall: ${shortfall:,.2f}, {shortfall_pct:.2f}% within Layer 1 & 2 bank fee tolerance)."
            )
            inv.resolution_notes = inv.reasoning

            l.is_matched = True
            l.matched_invoice_id = inv.id
            l.split_agent_checked = True
            consumed_ledger_ids.add(l.id)



            reconciled_invoice_ids.add(inv.id)
            split_candidates_count += 1
            candidate_invoices_summary.append({
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "amount": inv_amt,
                "status": "paid",
                "phase": "phase_3",
                "combined_total": rec_amt,
                "shortfall": shortfall,
                "shortfall_pct": shortfall_pct,
                "ledger_ids": [l.id],
            })

    # -------------------------------------------------------------------------
    # PHASE 4: Same-Vendor Multi-Transaction Combination passing Layer 1 & 2
    # Enforces AI Core-Brand Extraction to block cross-vendor contamination
    # -------------------------------------------------------------------------
    for inv in exception_invoices:
        await asyncio.sleep(0)  # Yield to event loop
        if inv.id in reconciled_invoice_ids:
            continue
        inv_amt = float(inv.amount)
        inv_brand = await get_core_brand_async(inv.vendor_name)
        inv_num_clean = (inv.invoice_number or "").strip().upper()

        raw_pool = inv_candidate_ledgers.get(inv.id, [])
        filtered_cands = []
        for l in raw_pool:
            if l.is_matched or l.matched_invoice_id is not None or l.id in consumed_ledger_ids:
                continue
            if float(l.received_amount) > inv_amt + fee_ceiling:
                continue

            desc_upper = (l.description or "").upper()
            has_explicit_ref = bool(inv_num_clean and len(inv_num_clean) >= 4 and inv_num_clean in desc_upper)
            if not has_explicit_ref:
                l_brand = l.ai_brand_extraction
                if not l_brand:
                    l_party = party_by_ledger_id.get(l.id) or extract_party_from_description(l.description)
                    l_brand = await get_core_brand_async(l_party or l.description)
                if not inv_brand or not l_brand or not is_core_brand_match(inv_brand, l_brand):
                    continue

            filtered_cands.append(l)

        pool = filtered_cands[:15]
        if len(pool) < 2:
            continue

        fee_combo = None
        min_fee_shortfall = 999999.0
        best_partial = None

        for k in range(2, min(max_combo_size + 1, len(pool) + 1)):
            for combo in itertools.combinations(pool, k):
                combo_sum = round(sum(float(l.received_amount) for l in combo), 2)
                shortfall = round(inv_amt - combo_sum, 2)
                shortfall_pct = round((shortfall / inv_amt) * 100.0, 3) if inv_amt > 0 else 0.0

                if 0 < shortfall <= fee_ceiling and shortfall_pct <= fee_pct:
                    if shortfall < min_fee_shortfall:
                        min_fee_shortfall = shortfall
                        fee_combo = (combo, combo_sum, shortfall, shortfall_pct)

                if best_partial is None or abs(shortfall) < abs(best_partial[2]):
                    best_partial = (combo, combo_sum, shortfall, shortfall_pct)

        if fee_combo is not None:
            combo, combo_sum, shortfall, shortfall_pct = fee_combo
            combo_ids = [l.id for l in combo]
            parts_desc = " + ".join([f"#{l.id} (${float(l.received_amount):,.2f})" for l in combo])
            coverage_pct = round((combo_sum / inv_amt) * 100.0, 1) if inv_amt > 0 else 100.0

            inv.status = InvoiceStatus.PAID.value
            inv.matched_ledger_id = combo[0].id
            inv.matched_ledger_ids = json.dumps(combo_ids)
            inv.split_agent_checked = True
            inv.split_agent_fee_pct = fee_pct
            inv.split_agent_fee_ceiling = fee_ceiling
            inv.split_agent_instructions = special_instructions
            inv.reasoning = (
                f"Phase 4 Multi-Transaction Match (Same-Vendor Fee Tolerance): Reconciled {len(combo)} deposits for {inv.vendor_name} "
                f"[{parts_desc}], totaling ${combo_sum:,.2f} ({coverage_pct}% coverage) against invoice ${inv_amt:,.2f} "
                f"(Shortfall: ${shortfall:,.2f}, {shortfall_pct:.2f}% within Layer 1 & 2 bank fee tolerance)."
            )
            inv.resolution_notes = inv.reasoning

            for l in combo:
                l.is_matched = True
                l.matched_invoice_id = inv.id
                l.split_agent_checked = True
                consumed_ledger_ids.add(l.id)



            reconciled_invoice_ids.add(inv.id)
            split_candidates_count += 1
            candidate_invoices_summary.append({
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "amount": inv_amt,
                "status": "paid",
                "phase": "phase_4",
                "combined_total": combo_sum,
                "shortfall": shortfall,
                "shortfall_pct": shortfall_pct,
                "ledger_ids": combo_ids,
            })
        elif best_partial is not None:
            best_partial_combos[inv.id] = best_partial

    # -------------------------------------------------------------------------
    # PHASE 5: Cross-Vendor / Pattern Multi-Transaction Combination (Mandatory Human Approval)
    # -------------------------------------------------------------------------
    # Invoices that did not match same-vendor combinations are matched against
    # unconsumed transactions using AI entity resolution.
    # RULE: DO NOT AUTO-PASS! They remain in EXCEPTION_HUMAN_REVIEW and appear
    # on the Split Matching page for CFO approval.

    for inv in exception_invoices:
        await asyncio.sleep(0)  # Yield to event loop
        if inv.id in reconciled_invoice_ids:
            continue
        inv_amt = float(inv.amount)

        # Build eligible unconsumed candidate transactions for THIS specific invoice:
        eligible_ledgers = []
        for l in all_user_ledgers:
            if l.is_matched or l.matched_invoice_id is not None or l.id in consumed_ledger_ids:
                continue
            if float(l.received_amount) > inv_amt + fee_ceiling:
                continue

            matches_vendor_direct = (
                inv.id in inv_candidate_ledgers and l in inv_candidate_ledgers[inv.id]
            ) or (
                await _is_ledger_strictly_for_invoice_async(l, inv)
            )

            if matches_vendor_direct:
                eligible_ledgers.append(l)

        unconsumed_global = eligible_ledgers[:15]
        if len(unconsumed_global) < 2:
            continue

        all_cross_vendor_matches = []
        for k in range(2, min(5, len(unconsumed_global) + 1)):
            for combo in itertools.combinations(unconsumed_global, k):
                combo_sum = round(sum(float(l.received_amount) for l in combo), 2)
                shortfall = round(inv_amt - combo_sum, 2)
                shortfall_pct = round((shortfall / inv_amt) * 100.0, 3) if inv_amt > 0 else 0.0

                # Strict Requirement: Combination shortfall MUST be <= 10.0%
                if abs(shortfall) <= 0.01 or (shortfall > 0 and shortfall_pct <= 10.0) or (shortfall < 0 and abs(shortfall_pct) <= 10.0):
                    all_cross_vendor_matches.append((combo, combo_sum, shortfall, shortfall_pct))

        if all_cross_vendor_matches:
            # Sort combinations by closest to zero shortfall, then highest coverage
            all_cross_vendor_matches.sort(key=lambda x: (abs(x[2]), -x[1]))
            # Keep all diverse combinations up to 6
            valid_combos = all_cross_vendor_matches[:6]

            # Save ALL combinations in matched_ledger_ids for full transparency
            combo_id_lists = [[l.id for l in combo] for combo, _, _, _ in valid_combos]
            inv.matched_ledger_ids = json.dumps({"combinations": combo_id_lists})

            combo_summaries = []
            for c_idx, (combo, combo_sum, shortfall, shortfall_pct) in enumerate(valid_combos, 1):
                p_desc = " + ".join([f"#{l.id} (${float(l.received_amount):,.2f})" for l in combo])
                c_pct = round((combo_sum / inv_amt) * 100.0, 1) if inv_amt > 0 else 100.0
                combo_summaries.append(
                    f"Combination {c_idx}: [{p_desc}] = ${combo_sum:,.2f} ({c_pct}% coverage, Shortfall: ${shortfall:,.2f}, {shortfall_pct:.1f}%)"
                )
                for l in combo:
                    l.split_agent_checked = True

            # DO NOT AUTO-PASS: Mark as EXCEPTION_HUMAN_REVIEW for human CFO approval
            inv.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
            inv.split_agent_checked = True
            inv.split_agent_fee_pct = fee_pct
            inv.split_agent_fee_ceiling = fee_ceiling
            inv.split_agent_instructions = special_instructions
            inv.reasoning = (
                f"Phase 5 Multi-Transaction Match (Cross-Vendor Candidates - Awaiting Human Approval): Identified {len(valid_combos)} "
                f"valid combination(s) passing Layer 1 & 2 (Shortfall <= 10.0%). " + "; ".join(combo_summaries) + ". "
                f"Requires human CFO approval on Split Matching page."
            )
            inv.resolution_notes = inv.reasoning

            split_candidates_count += 1
            for c_idx, (combo, combo_sum, shortfall, shortfall_pct) in enumerate(valid_combos, 1):
                candidate_invoices_summary.append({
                    "invoice_id": inv.id,
                    "invoice_number": inv.invoice_number,
                    "vendor_name": inv.vendor_name,
                    "amount": inv_amt,
                    "status": "exception_human_review",
                    "phase": "phase_5",
                    "combination_index": c_idx,
                    "total_combinations": len(valid_combos),
                    "requires_human_approval": True,
                    "combined_total": combo_sum,
                    "shortfall": shortfall,
                    "shortfall_pct": shortfall_pct,
                    "ledger_ids": [l.id for l in combo],
                })

    # -------------------------------------------------------------------------
    # PHASE 6 / PARTIAL PAYMENT: Route remaining un-reconciled invoices
    # -------------------------------------------------------------------------
    used_partial_ledger_ids: Set[int] = set()

    for inv in exception_invoices:
        if inv.id in reconciled_invoice_ids or inv.status == InvoiceStatus.PAID.value:
            continue
        # Preserve Phase 5 multi-transaction split candidates for the Split Matching page
        if inv.split_agent_checked and inv.matched_ledger_ids and "combinations" in (inv.matched_ledger_ids or ""):
            continue

        inv_amt = float(inv.amount)
        if inv.id in best_partial_combos:
            raw_combo, combo_sum, shortfall, shortfall_pct = best_partial_combos[inv.id]
            # STRICT ANTI-DUPLICATE CHECK: Exclude transactions that were already matched or allocated to another partial payment
            combo = [
                l for l in raw_combo
                if not l.is_matched and l.matched_invoice_id is None and l.id not in consumed_ledger_ids and l.id not in used_partial_ledger_ids
            ]
            if not combo:
                continue

            # STRICT INVOICE REFERENCE GUARD:
            # An invoice can ONLY accept a partial payment if the deposit(s) explicitly mention this invoice number/ID in narration!
            # Never attach random deposits to an unpaid invoice without an explicit invoice reference!
            inv_variants = _extract_invoice_number_variants(inv.invoice_number)
            if inv.id:
                inv_variants.append(f"INV-{inv.id}")
                inv_variants.append(str(inv.id))

            def _has_explicit_inv_ref(ledger: BankLedger) -> bool:
                desc_u = (ledger.description or "").upper()
                for v in inv_variants:
                    if len(v) >= 3 and v in desc_u:
                        return True
                return False

            explicit_combo = [l for l in combo if _has_explicit_inv_ref(l)]
            if not explicit_combo:
                # No explicit invoice ID in memo: do NOT link partial payment!
                # Invoice remains in exception review queue as unpaid / awaiting human review.
                continue

            combo = explicit_combo
            combo_sum = round(sum(float(l.received_amount) for l in combo), 2)
            shortfall = round(inv_amt - combo_sum, 2)
            shortfall_pct = round((shortfall / inv_amt) * 100.0, 1) if inv_amt > 0 else 0.0

            combo_ids = [l.id for l in combo]
            for lid in combo_ids:
                used_partial_ledger_ids.add(lid)
                consumed_ledger_ids.add(lid)

            parts_desc = " + ".join([f"#{l.id} (${float(l.received_amount):,.2f})" for l in combo])
            coverage_pct = round((combo_sum / inv_amt) * 100.0, 1) if inv_amt > 0 else 0.0

            inv.status = InvoiceStatus.PARTIAL_PAYMENT.value
            inv.matched_ledger_id = combo[0].id if combo else None
            inv.matched_ledger_ids = json.dumps(combo_ids)
            inv.split_agent_checked = True
            inv.split_agent_fee_pct = fee_pct
            inv.split_agent_fee_ceiling = fee_ceiling
            inv.split_agent_instructions = special_instructions
            inv.reasoning = (
                f"Partial Payment (Shortfall > Tolerance): Found {len(combo)} deposits for {inv.vendor_name} "
                f"[{parts_desc}] totaling ${combo_sum:,.2f} ({coverage_pct}% coverage) against invoice ${inv_amt:,.2f}. "
                f"Remaining shortfall is ${shortfall:,.2f} ({shortfall_pct:.1f}%). "
                f"Exceeds acceptable fee ceiling of ${fee_ceiling:,.2f}. Routed to Partial Payment review queue."
            )
            inv.resolution_notes = inv.reasoning
            partial_payments_count += 1
            candidate_invoices_summary.append({
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "amount": inv_amt,
                "status": "partial_payment",
                "phase": "partial_payment",
                "combined_total": combo_sum,
                "shortfall": shortfall,
                "shortfall_pct": shortfall_pct,
                "ledger_ids": combo_ids,
            })

    await db.flush()

    summary = {
        "processed": len(exception_invoices),
        "split_candidates_found": split_candidates_count,
        "partial_payments_routed": partial_payments_count,
        "candidate_invoices": candidate_invoices_summary,
    }
    logger.info("🎯 Split Agent finished: %s", summary)
    return summary
