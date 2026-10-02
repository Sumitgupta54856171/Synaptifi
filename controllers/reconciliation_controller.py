"""controllers/reconciliation_controller.py - AI agent reconciliation, multi-match split payments, and partial matching."""

import json
import logging
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from agent import AgentState, agent_graph, run_autonomous_agent
from ai_entity_resolver import extract_party_from_description, load_historical_vendor_associations
from auth import get_current_user, get_user_id, verify_clerk_token
from billing_service import require_feature
from database import get_db
from email_service import is_gmail_configured, send_real_gmail
from models import BankLedger, Company, Invoice, InvoiceStatus, User, VendorAssociationHistory
from multi_reconciler import apply_multi_match, find_multi_matches_for_invoices
from partial_reconciler import (
    accept_partial_match,
    approve_partial_complete,
    auto_approve_qualified_partials,
    get_partial_matching_stats,
    reject_partial_match,
    scan_partial_matches,
)
from rbac_service import get_active_company, log_audit_event
from reconciliation_auditor import audit_user_reconciliation, resolve_duplicate_matches_for_user
from split_agent import _is_ledger_strictly_for_invoice
from schemas import (
    AcceptPartialMatchRequest,
    AgentSummaryResponse,
    ApplyMultiMatchRequest,
    ApplyMultiMatchResponse,
    ApprovePartialCompleteRequest,
    ApprovePartialCompleteResponse,
    ApproveVendorPatternRequest,
    ApproveVendorPatternResponse,
    AutoApproveQualifiedPartialsResponse,
    PartialSettingsUpdateRequest,
    PartialSettingsResponse,
    RejectSplitCandidateRequest,
    RejectSplitCandidateResponse,
    SplitSettingsUpdateRequest,
    SplitSettingsResponse,
    MultiMatchScanResponse,
    PartialMatchCandidate,
    PartialMatchScanResponse,
    PartialMatchingStatsResponse,
    ReconciliationAuditReport,
    RejectPartialMatchRequest,
    ResolveDuplicateMatchesResponse,
    RunReconciliationRequest,
    SendRemainderNoticeRequest,
)
from services.tax_service import prepare_tax_invoices_for_reconciliation

logger = logging.getLogger('autocfo.controllers.reconciliation')

router = APIRouter(tags=['AI Agent Reconciliation & Matching'])

# AI Agent Reconciliation Endpoint
# ---------------------------------------------------------



@router.post(
    "/api/agent/run-reconciliation",
    tags=["AI Agent"],
    summary="Trigger autonomous LangGraph reconciliation agent",
)
async def run_reconciliation_endpoint(
    payload: Optional[RunReconciliationRequest] = None,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Execute autonomous reconciliation and return full summary with aliases."""
    uid = get_user_id(current_user)
    try:
        special_instructions = payload.special_instructions if payload else None
        expected_fee_pct = payload.expected_fee_pct if payload else None
        max_fee_amount = payload.max_fee_amount if payload else None
        summary = await run_autonomous_agent(
            user_id=uid,
            special_instructions=special_instructions,
            expected_fee_pct=expected_fee_pct,
            max_fee_amount=max_fee_amount,
        )
        logger.info("Autonomous reconciliation finished for user %s: %s", uid, summary)
        return summary
    except Exception as e:
        logger.error("Reconciliation failed: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Reconciliation failed: {str(e)}",
        )


@router.post(
    "/api/agent/trigger",
    tags=["AI Agent"],
    summary="Trigger autonomous LangGraph reconciliation agent (POST alias)",
)
async def trigger_agent_post_endpoint(
    payload: Optional[RunReconciliationRequest] = None,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Execute autonomous reconciliation returning compact processed, paid, exceptions format."""
    uid = get_user_id(current_user)
    try:
        special_instructions = payload.special_instructions if payload else None
        expected_fee_pct = payload.expected_fee_pct if payload else None
        max_fee_amount = payload.max_fee_amount if payload else None
        summary = await run_autonomous_agent(
            user_id=uid,
            special_instructions=special_instructions,
            expected_fee_pct=expected_fee_pct,
            max_fee_amount=max_fee_amount,
        )
        return {
            "processed": summary["processed"],
            "paid": summary["paid"],
            "exceptions": summary["exceptions"],
        }
    except Exception as e:
        logger.error("Reconciliation trigger failed: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Reconciliation trigger failed: {str(e)}",
        )


@router.get(
    "/api/agent/trigger",
    tags=["AI Agent"],
    summary="Trigger autonomous LangGraph reconciliation agent (GET alias)",
)
async def trigger_agent_get_endpoint(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Execute autonomous reconciliation returning compact processed, paid, exceptions format."""
    uid = get_user_id(current_user)
    try:
        summary = await run_autonomous_agent(user_id=uid)
        return {
            "processed": summary["processed"],
            "paid": summary["paid"],
            "exceptions": summary["exceptions"],
        }
    except Exception as e:
        logger.error("Reconciliation trigger failed: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Reconciliation trigger failed: {str(e)}",
        )


# ---------------------------------------------------------
# Duplicate Match Audit & Auto-Resolution Endpoints
# ---------------------------------------------------------
@router.get(
    "/api/reconciliation/audit-duplicate-matches",
    response_model=ReconciliationAuditReport,
    tags=["AI Agent", "Reconciliation Audit"],
    summary="Audit duplicate ledger transactions and balance discrepancies",
)
async def audit_duplicate_matches_endpoint(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
    _feat_guard: User = Depends(require_feature("duplicate_review")),
):
    """Deep audit to verify invoice sum vs transaction sum and detect duplicate ledger mappings."""
    uid = get_user_id(current_user)
    try:
        report = await audit_user_reconciliation(session=db, user_id=uid)
        return report
    except Exception as e:
        logger.error("Reconciliation audit failed: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Reconciliation audit failed: {str(e)}",
        )


@router.post(
    "/api/reconciliation/resolve-duplicate-matches",
    response_model=ResolveDuplicateMatchesResponse,
    tags=["AI Agent", "Reconciliation Audit"],
    summary="Automatically resolve duplicate matched transactions",
)
async def resolve_duplicate_matches_endpoint(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
    _feat_guard: User = Depends(require_feature("duplicate_review")),
):
    """Automatically resolve duplicate transaction reuse: retains the primary match and flags conflicting invoices as exceptions."""
    uid = get_user_id(current_user)
    try:
        result = await resolve_duplicate_matches_for_user(session=db, user_id=uid)
        return result
    except Exception as e:
        logger.error("Duplicate resolution failed: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Duplicate resolution failed: {str(e)}",
        )





# Multi-Transaction Reconciliation Endpoints (Split Payments)
# ---------------------------------------------------------


import re as _re


@router.get(
    "/api/reconciliation/multi-match/pre-identified",
    tags=["Multi-Transaction Reconciliation"],
    summary="Return invoices with 2 or more bank ledger transactions flagged as split payments",
)
async def get_pre_identified_split_candidates(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Return exception invoices where 2 or more bank ledger entries are linked to
    one invoice — these are true split payment candidates requiring human approval.

    QUALIFICATION: An invoice is a split candidate when:
    - Status = exception_human_review
    - Reasoning contains split keywords: 'split', 'multi-deposit', 'multi-transaction'
    - Reasoning explicitly names 2 or more 'Ledger #NNNN' IDs
    - Those 2 or more ledger records exist in bank_ledger table

    Single-ledger shortfall invoices are NEVER shown here.
    """
    uid = get_user_id(current_user)

    # Check invoices flagged with split_agent_checked=True OR containing split keywords in reasoning
    strict_keywords = ["split", "multi-deposit", "multi deposit", "multi-transaction"]
    keyword_filters = [
        or_(
            Invoice.reasoning.ilike(f"%{kw}%"),
            Invoice.resolution_notes.ilike(f"%{kw}%"),
        )
        for kw in strict_keywords
    ]
    query = select(Invoice).where(
        Invoice.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
        or_(
            Invoice.split_agent_checked == True,
            *keyword_filters,
        ),
    )
    if uid is not None:
        query = query.where(Invoice.user_id == uid)

    res = await db.execute(query.order_by(Invoice.id.desc()).limit(200))
    invoices = list(res.scalars().all())

    candidates = []
    for inv in invoices:
        reasoning_text = f"{inv.reasoning or ''} {inv.resolution_notes or ''}"
        inv_amount = round(float(inv.amount), 2)

        # Check if structured combinations were saved in inv.matched_ledger_ids (e.g. Phase 5 all combinations)
        structured_combos: List[List[int]] = []
        if inv.matched_ledger_ids:
            try:
                parsed = json.loads(inv.matched_ledger_ids)
                if isinstance(parsed, dict) and "combinations" in parsed and isinstance(parsed["combinations"], list):
                    for c in parsed["combinations"]:
                        if isinstance(c, list) and len(c) >= 2:
                            structured_combos.append([int(x) for x in c])
                elif isinstance(parsed, list):
                    if len(parsed) >= 2 and all(isinstance(x, (int, str)) for x in parsed):
                        structured_combos.append([int(x) for x in parsed])
                    elif all(isinstance(x, list) for x in parsed):
                        for c in parsed:
                            if isinstance(c, list) and len(c) >= 2:
                                structured_combos.append([int(x) for x in c])
            except Exception:
                pass

        if structured_combos:
            # Multi-combination support (Phase 5 all combinations)
            all_ledger_ids = list({lid for combo in structured_combos for lid in combo})
            ledger_res = await db.execute(
                select(BankLedger).where(BankLedger.id.in_(all_ledger_ids))
            )
            ledger_map = {l.id: l for l in ledger_res.scalars().all()}

            total_combos = len(structured_combos)
            valid_combos_for_inv = []
            for c_idx, combo_ids in enumerate(structured_combos, 1):
                combo_ledgers = [
                    ledger_map[lid] for lid in combo_ids 
                    if lid in ledger_map and not ledger_map[lid].is_matched and ledger_map[lid].matched_invoice_id is None
                ]
                if len(combo_ledgers) < 2 or len(combo_ledgers) < len(combo_ids):
                    continue

                total_ledger_amount = round(sum(float(l.received_amount) for l in combo_ledgers), 2)
                shortfall = round(inv_amount - total_ledger_amount, 2)
                shortfall_pct = round((shortfall / inv_amount * 100), 2) if inv_amount > 0 else 0.0
                coverage_pct = round((total_ledger_amount / inv_amount * 100), 1) if inv_amount > 0 else 0.0

                # Strict requirement: shortfall must be <= 10.0%
                if shortfall > 0 and shortfall_pct > 10.0:
                    continue
                if shortfall < 0 and abs(shortfall_pct) > 10.0:
                    continue

                valid_combos_for_inv.append({
                    "candidate_id": f"{inv.id}-combo-{c_idx}",
                    "invoice_id": inv.id,
                    "invoice_number": inv.invoice_number,
                    "vendor_name": inv.vendor_name,
                    "invoice_amount": inv_amount,
                    "total_ledger_amount": total_ledger_amount,
                    "shortfall": shortfall,
                    "coverage_pct": coverage_pct,
                    "status": inv.status,
                    "reasoning": reasoning_text.strip()[:400],
                    "confidence": 90,
                    "match_type": "PRE_IDENTIFIED_SPLIT",
                    "requires_human_review": True,
                    "combination_index": c_idx,
                    "total_combinations": total_combos,
                    "transactions": [
                        {
                            "id": l.id,
                            "amount": round(float(l.received_amount), 2),
                            "transaction_date": str(l.transaction_date),
                            "description": l.description or "",
                            "is_matched": l.is_matched,
                            "party_name": extract_party_from_description(l.description or ""),
                        }
                        for l in combo_ledgers
                    ],
                })
            candidates.extend(valid_combos_for_inv)
            continue

        # Extract all Ledger IDs from reasoning — agent writes both:
        #   "Ledger #4755 ($3,551.77) and #4756 ($3,865.07)"
        # So match both "Ledger #NNNN" and bare " #NNNN" formats
        ledger_ids_in_text = list({
            int(m)
            for m in _re.findall(r'(?:[Ll]edger\s*)?#(\d{3,6})', reasoning_text)
            if 100 <= int(m) <= 999999  # filter out non-ledger numbers
        })

        # Must have 2 or more ledger IDs mentioned
        if len(ledger_ids_in_text) < 2:
            continue

        # Fetch those ledger records from DB
        ledger_res = await db.execute(
            select(BankLedger).where(BankLedger.id.in_(ledger_ids_in_text))
        )
        raw_ledger_entries = list(ledger_res.scalars().all())

        # For Phase 5 cross-vendor candidates flagged by Split Agent, include identified ledgers for CFO review
        is_cross_vendor = "cross-vendor" in reasoning_text.lower() or "phase 5" in reasoning_text.lower()
        if is_cross_vendor:
            ledger_entries = raw_ledger_entries
        else:
            ledger_entries = [
                l for l in raw_ledger_entries
                if _is_ledger_strictly_for_invoice(l, inv)
            ]

        # Strictly exclude any transaction that is already matched or consumed
        ledger_entries = [
            l for l in ledger_entries
            if not l.is_matched and l.matched_invoice_id is None
        ]

        # Must have 2 or more actual bank ledger records
        if len(ledger_entries) < 2:
            continue

        total_ledger_amount = round(sum(float(l.received_amount) for l in ledger_entries), 2)
        shortfall = round(inv_amount - total_ledger_amount, 2)
        shortfall_pct = round((shortfall / inv_amount * 100), 2) if inv_amount > 0 else 0.0
        coverage_pct = round((total_ledger_amount / inv_amount * 100), 1) if inv_amount > 0 else 0.0

        # RULE: Split page only shows candidates whose shortfall is <= 10%
        # Candidates with shortfall > 10% belong in Partial Payment queue
        if shortfall > 0 and shortfall_pct > 10.0:
            continue
        if shortfall < 0 and abs(shortfall_pct) > 10.0:
            continue

        candidates.append({
            "candidate_id": f"{inv.id}-combo-1",
            "invoice_id": inv.id,
            "invoice_number": inv.invoice_number,
            "vendor_name": inv.vendor_name,
            "invoice_amount": inv_amount,
            "total_ledger_amount": total_ledger_amount,
            "shortfall": shortfall,
            "coverage_pct": coverage_pct,
            "status": inv.status,
            "reasoning": reasoning_text.strip()[:400],
            "confidence": 90,
            "match_type": "PRE_IDENTIFIED_SPLIT",
            "requires_human_review": True,
            "combination_index": 1,
            "total_combinations": 1,
            "transactions": [
                {
                    "id": l.id,
                    "amount": round(float(l.received_amount), 2),
                    "transaction_date": str(l.transaction_date),
                    "description": l.description or "",
                    "is_matched": l.is_matched,
                    "party_name": extract_party_from_description(l.description or ""),
                }
                for l in ledger_entries
            ],
        })

    return {
        "status": "success",
        "total_pre_identified": len(candidates),
        "candidates": candidates,
    }


@router.post(
    "/api/reconciliation/multi-match/scan",
    response_model=MultiMatchScanResponse,
    tags=["Multi-Transaction Reconciliation"],
    summary="Scan for multi-transaction combinations matching exception invoices",
)
async def scan_multi_transaction_matches(
    invoice_id: Optional[int] = Query(None, description="Optional single invoice ID to evaluate"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """AI Agent scanning exception invoices and finding combinations of 2 or more split bank ledger
    transactions that sum to the invoice amount (e.g. $500 + $300 + $200 = $1,000).
    """
    uid = get_user_id(current_user)
    try:
        result = await find_multi_matches_for_invoices(db=db, invoice_id=invoice_id, user_id=uid)
        return result
    except Exception as exc:
        logger.error("Error running multi-transaction match scan: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to scan multi-transaction matches: {str(exc)}",
        )


@router.post(
    "/api/reconciliation/multi-match/scan/{invoice_id}",
    response_model=MultiMatchScanResponse,
    tags=["Multi-Transaction Reconciliation"],
    summary="Scan for multi-transaction combinations for a specific invoice",
)
async def scan_multi_match_for_single_invoice(
    invoice_id: int,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Scan for split payment combinations matching a specific single exception invoice."""
    uid = get_user_id(current_user)
    try:
        result = await find_multi_matches_for_invoices(db=db, invoice_id=invoice_id, user_id=uid)
        return result
    except Exception as exc:
        logger.error("Error running multi-match scan for invoice #%d: %s", invoice_id, exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to scan multi-matches for invoice #{invoice_id}: {str(exc)}",
        )


@router.post(
    "/api/reconciliation/multi-match/apply",
    response_model=ApplyMultiMatchResponse,
    tags=["Multi-Transaction Reconciliation"],
    summary="Combine multiple bank ledger transactions to reconcile an invoice",
)
async def apply_multi_transaction_match(
    payload: ApplyMultiMatchRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Atomically combines 2 or more bank ledger transactions and reconciles the target invoice:
    - Updates invoice status to 'paid'
    - Updates all combined bank ledger entries to is_matched=True and links matched_invoice_id
    - Records comprehensive audit trail in resolution notes and reasoning
    """
    uid = get_user_id(current_user)
    try:
        result = await apply_multi_match(
            db=db,
            invoice_id=payload.invoice_id,
            ledger_ids=payload.ledger_ids,
            notes=payload.notes,
            user_id=uid,
        )
        return result
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error("Error applying multi-transaction match: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to apply multi-transaction match: {str(exc)}",
        )


@router.post(
    "/api/reconciliation/multi-match/reject",
    response_model=RejectSplitCandidateResponse,
    tags=["Multi-Transaction Reconciliation"],
    summary="Reject a split match candidate and leave the invoice in exceptions review",
)
async def reject_split_candidate(
    payload: RejectSplitCandidateRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Reject a split candidate combination:
    - Clears split candidate flag (split_agent_checked = False) so it no longer appears on the Split page
    - Keeps invoice in exception_human_review status
    - Appends rejection reason to reasoning and resolution_notes for human CFO audit
    """
    uid = get_user_id(current_user)
    inv = await db.get(Invoice, payload.invoice_id)
    if not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Invoice #{payload.invoice_id} not found.")

    if uid is not None and inv.user_id not in (None, uid):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this invoice.")

    # Remove from split candidate list
    inv.split_agent_checked = False
    inv.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value

    rejection_msg = payload.reason or "Split match combination rejected by CFO review."
    inv.reasoning = f"Split match candidate rejected: {rejection_msg} Retained in Exceptions queue for manual review."
    inv.resolution_notes = inv.reasoning

    await db.commit()
    await db.refresh(inv)

    return RejectSplitCandidateResponse(
        status="success",
        message=f"Split candidate rejected. Invoice #{inv.invoice_number or inv.id} remains in Exceptions review.",
        invoice_id=inv.id,
        invoice_status=inv.status,
    )


@router.post(
    "/api/reconciliation/vendor-association/approve-pattern",
    response_model=ApproveVendorPatternResponse,
    tags=["Vendor Association", "Multi-Transaction Reconciliation"],
    summary="Approve and record a vendor-to-bank-party pattern in VendorAssociationHistory",
)
async def approve_vendor_pattern_endpoint(
    payload: ApproveVendorPatternRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Save an approved vendor <-> bank transaction party relationship into VendorAssociationHistory.
    Immediately refreshes in-memory dynamic vendor cache across all reconciliation phases.
    """
    uid = get_user_id(current_user)
    v_clean = payload.vendor_name.strip()
    p_clean = payload.bank_party_name.strip()

    if not v_clean or not p_clean:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vendor name and bank party name must both be provided.",
        )

    existing_stmt = select(VendorAssociationHistory).where(
        VendorAssociationHistory.vendor_name.ilike(v_clean),
        VendorAssociationHistory.bank_party_name.ilike(p_clean),
    )
    if uid is not None:
        existing_stmt = existing_stmt.where(
            or_(VendorAssociationHistory.user_id == uid, VendorAssociationHistory.user_id.is_(None))
        )
    existing_res = await db.execute(existing_stmt)
    assoc = existing_res.scalars().first()

    if not assoc:
        assoc = VendorAssociationHistory(
            vendor_name=v_clean,
            bank_party_name=p_clean,
            verified_by_user_id=uid,
            source_invoice_id=payload.source_invoice_id,
            notes=payload.notes or f"Verified pattern '{p_clean}' -> '{v_clean}' by user approval in Split Reconciliation.",
            user_id=uid,
        )
        db.add(assoc)
        await db.commit()
        await db.refresh(assoc)
    else:
        assoc.verified_by_user_id = uid
        if payload.source_invoice_id:
            assoc.source_invoice_id = payload.source_invoice_id
        if payload.notes:
            assoc.notes = payload.notes
        await db.commit()
        await db.refresh(assoc)

    # Immediately reload verified associations into ai_entity_resolver runtime cache!
    await load_historical_vendor_associations(db, user_id=uid)

    logger.info("Successfully approved vendor pattern: %s <-> %s (id=%s)", v_clean, p_clean, assoc.id)

    return ApproveVendorPatternResponse(
        status="success",
        message=f"Verified relationship '{p_clean}' ↔ '{v_clean}' recorded and loaded into reconciliation phases.",
        association_id=assoc.id,
        vendor_name=v_clean,
        bank_party_name=p_clean,
    )



@router.get(
    "/api/reconciliation/split-settings",
    response_model=SplitSettingsResponse,
    tags=["Multi-Transaction Reconciliation"],
    summary="Get user-configured split payment auto-acceptance limits",
)
async def get_split_settings(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve user-configured threshold for auto-accepting split invoice shortfalls."""
    uid = get_user_id(current_user)
    if not uid:
        return SplitSettingsResponse(split_auto_accept_pct=None, split_auto_accept_amount=None)

    user = await db.get(User, uid)
    if not user:
        return SplitSettingsResponse(split_auto_accept_pct=None, split_auto_accept_amount=None)

    return SplitSettingsResponse(
        split_auto_accept_pct=user.split_auto_accept_pct,
        split_auto_accept_amount=user.split_auto_accept_amount,
    )


@router.post(
    "/api/reconciliation/split-settings",
    response_model=SplitSettingsResponse,
    tags=["Multi-Transaction Reconciliation"],
    summary="Save user-configured split payment auto-acceptance limits (pct or amount)",
)
async def update_split_settings(
    payload: SplitSettingsUpdateRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Update user-configured shortfall limits.
    Only one limit (percentage or amount) should be active.
    When saved, splits within this limit can be accepted automatically.
    """
    uid = get_user_id(current_user)
    if not uid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")

    user = await db.get(User, uid)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    # Mutually exclusive pick: if percent is provided, clear amount; if amount is provided, clear percent
    if payload.split_auto_accept_pct is not None and payload.split_auto_accept_pct > 0:
        user.split_auto_accept_pct = round(payload.split_auto_accept_pct, 2)
        user.split_auto_accept_amount = None
    elif payload.split_auto_accept_amount is not None and payload.split_auto_accept_amount > 0:
        user.split_auto_accept_amount = round(payload.split_auto_accept_amount, 2)
        user.split_auto_accept_pct = None
    else:
        user.split_auto_accept_pct = None
        user.split_auto_accept_amount = None

    await db.commit()
    await db.refresh(user)

    return SplitSettingsResponse(
        status="success",
        split_auto_accept_pct=user.split_auto_accept_pct,
        split_auto_accept_amount=user.split_auto_accept_amount,
        message="Split auto-acceptance limits saved successfully.",
    )


@router.post(
    "/api/reconciliation/multi-match/auto-accept-qualified",
    tags=["Multi-Transaction Reconciliation"],
    summary="Automatically reconcile all split candidates meeting user configured limits with anti-duplicate locks",
)
async def auto_accept_qualified_splits(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Scan and automatically accept split candidate invoices that meet user-defined limits.
    STRICT SECURITY CONTROLS:
    - Zero reuse: If ANY transaction is already is_matched=True, it is rejected and NEVER consumed.
    - Anti-duplicate: Locks transactions so no two invoices can ever claim the same bank ledger transaction.
    """
    uid = get_user_id(current_user)
    if not uid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")

    user = await db.get(User, uid)
    if not user or (user.split_auto_accept_pct is None and user.split_auto_accept_amount is None):
        return {
            "status": "skipped",
            "message": "No custom shortfall limit configured. Please set a percent or amount limit first.",
            "auto_accepted_count": 0,
        }

    user_pct_limit = user.split_auto_accept_pct
    user_amt_limit = user.split_auto_accept_amount

    # Fetch pre-identified split candidates
    pre_id_response = await get_pre_identified_split_candidates(current_user=current_user, db=db)
    candidates = pre_id_response.get("candidates", [])

    auto_accepted = []
    consumed_in_batch = set()

    for cand in candidates:
        inv_id = cand["invoice_id"]
        txns = cand.get("transactions", [])
        ledger_ids = [t["id"] for t in txns]
        inv_amt = float(cand["invoice_amount"])
        shortfall = float(cand["shortfall"])

        if len(ledger_ids) < 2:
            continue

        # Prevent duplicate in-batch collision: if any ledger was already accepted in this batch, skip
        if any(lid in consumed_in_batch for lid in ledger_ids):
            continue

        # Evaluate against user's custom limit
        # If shortfall <= 0, ledger exceeded invoice (exceed amount = abs(shortfall))
        is_exceed = shortfall < 0.0
        gap_amount = abs(shortfall)
        gap_pct = (gap_amount / inv_amt * 100.0) if inv_amt > 0 else 0.0
        qualifies = False

        if is_exceed:
            # Overpayment / Exceed amount rule:
            # If exceed percentage is <= user's configured percent limit (e.g. 2%), auto-accept
            # If exceed dollar amount is <= user's configured dollar limit, auto-accept
            if user_pct_limit is not None and gap_pct <= user_pct_limit:
                qualifies = True
            elif user_amt_limit is not None and gap_amount <= user_amt_limit:
                qualifies = True
            # If exceed is above the limit, leave it for human CFO review (not auto-accepted)
        else:
            # Shortfall rule:
            if user_pct_limit is not None and gap_pct <= user_pct_limit:
                qualifies = True
            elif user_amt_limit is not None and gap_amount <= user_amt_limit:
                qualifies = True

        if not qualifies:
            continue

        # Security check: Check DB to make sure no ledger is already matched
        ledger_check = await db.execute(
            select(BankLedger).where(BankLedger.id.in_(ledger_ids))
        )
        current_ledgers = list(ledger_check.scalars().all())
        if any(l.is_matched or l.matched_invoice_id is not None for l in current_ledgers) or len(current_ledgers) != len(ledger_ids):
            continue

        try:
            res = await apply_multi_match(
                db=db,
                invoice_id=inv_id,
                ledger_ids=ledger_ids,
                notes=f"Auto-accepted by Split Agent rule (User Limit: {user_pct_limit}% / ${user_amt_limit}). Shortfall: ${shortfall:.2f}.",
                user_id=uid,
            )
            for lid in ledger_ids:
                consumed_in_batch.add(lid)
            auto_accepted.append(inv_id)
        except Exception as e:
            logger.warning("Could not auto-accept split for invoice #%d: %s", inv_id, e)

    return {
        "status": "success",
        "auto_accepted_count": len(auto_accepted),
        "invoice_ids": auto_accepted,
        "message": f"Successfully auto-reconciled {len(auto_accepted)} split invoice(s) within your configured limit.",
    }


# ---------------------------------------------------------
# Partial Payment Reconciliation Endpoints
# ---------------------------------------------------------
@router.get(
    "/api/partial-matching/candidates",
    response_model=PartialMatchScanResponse,
    tags=["Partial Reconciliation"],
    summary="Scan for partial payment matches across invoices and bank ledger deposits",
)
async def get_partial_match_candidates(
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Scan active unpaid invoices (including AI exception flagged partial payments) and detect
    correlated bank ledger deposits that partially cover or complete the remaining balance.
    """
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False
    scoped_uid = None if (is_demo or uid == 1) else uid
    header_cid = request.headers.get("X-Company-ID")
    target_cid = int(header_cid) if header_cid and str(header_cid).isdigit() else None
    try:
        result = await scan_partial_matches(db=db, user_id=scoped_uid, company_id=target_cid)
        return result
    except Exception as exc:
        logger.error("Error scanning partial matches: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to scan partial matches: {str(exc)}",
        )


@router.get(
    "/api/partial-matching/stats",
    response_model=PartialMatchingStatsResponse,
    tags=["Partial Reconciliation"],
    summary="Get aggregated statistics for partial payment reconciliation",
)
async def get_partial_stats(
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Returns total partially settled invoices count, paid volume, and remaining unpaid balance."""
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False
    scoped_uid = None if (is_demo or uid == 1) else uid
    header_cid = request.headers.get("X-Company-ID")
    target_cid = int(header_cid) if header_cid and str(header_cid).isdigit() else None
    try:
        return await get_partial_matching_stats(db=db, user_id=scoped_uid, company_id=target_cid)
    except Exception as exc:
        logger.error("Error fetching partial matching stats: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch partial stats: {str(exc)}",
        )


@router.post(
    "/api/partial-matching/accept",
    tags=["Partial Reconciliation"],
    summary="Accept a partial payment match with automatic Reminder & Alert creation",
)
async def accept_partial_payment_candidate(
    payload: AcceptPartialMatchRequest,
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Human review approval of a partial payment match:
    - Credits bank ledger transaction to the invoice
    - Computes remaining unpaid balance
    - If fully settled (100%), updates invoice status to 'paid'
    - Automatically creates a Reminder for the remaining balance and due date
    - Logs alert issue and drafts/sends notification to vendor regarding remainder
    """
    uid = get_user_id(current_user)
    header_cid = request.headers.get("X-Company-ID")
    target_cid = int(header_cid) if header_cid and str(header_cid).isdigit() else None
    user_email = (current_user or {}).get("email") or "finance@company.com"

    try:
        result = await accept_partial_match(
            db=db,
            invoice_id=payload.invoice_id,
            ledger_id=payload.ledger_id,
            user_email=user_email,
            user_id=uid,
            company_id=target_cid,
            custom_notes=payload.custom_notes,
            send_email=payload.send_email,
        )
        return result
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error("Error accepting partial match: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to accept partial match: {str(exc)}",
        )


@router.post(
    "/api/partial-matching/reject",
    tags=["Partial Reconciliation"],
    summary="Reject a partial payment match candidate",
)
async def reject_partial_payment_candidate(
    payload: RejectPartialMatchRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Rejects a partial candidate, recording reviewer audit remarks while keeping ledger entry available."""
    try:
        return await reject_partial_match(
            db=db,
            invoice_id=payload.invoice_id,
            ledger_id=payload.ledger_id,
            reason=payload.reason,
        )
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error("Error rejecting partial match: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to reject partial match: {str(exc)}",
        )


@router.post(
    "/api/partial-matching/send-remainder-notice",
    tags=["Partial Reconciliation"],
    summary="Dispatch remainder payment reminder email to vendor",
)
async def send_remainder_notice_endpoint(
    payload: SendRemainderNoticeRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Sends or resends an official statement notice to the vendor detailing the remaining balance due."""
    inv_res = await db.execute(select(Invoice).where(Invoice.id == payload.invoice_id))
    inv = inv_res.scalar_one_or_none()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    recipient = inv.vendor_email or (current_user or {}).get("email") or "vendor@sample.com"
    subject = f"URGENT REMINDER: Outstanding Balance for Invoice #{inv.invoice_number or inv.id}"
    body = (
        f"Dear {inv.vendor_name},\n\n"
        f"This is an automated notice regarding Invoice #{inv.invoice_number or inv.id} (Due: {inv.due_date}).\n"
        f"A partial payment has been applied, and an outstanding remainder remains due.\n\n"
        f"{payload.custom_message or 'Please remit the remaining payment at your earliest convenience.'}\n\n"
        f"Sincerely,\nAutonomous Office of the CFO"
    )

    sent = False
    if is_gmail_configured() and inv.vendor_email:
        try:
            send_real_gmail(to_email=inv.vendor_email, subject=subject, body=body)
            sent = True
        except Exception as e:
            logger.warning("Failed to send notice via Gmail: %s", e)

    return {
        "status": "success",
        "sent": sent,
        "recipient": recipient,
        "message": f"Remainder notice {'dispatched via Gmail' if sent else 'generated (simulated)'} to {recipient}.",
    }


@router.post(
    "/api/partial-matching/invoices/{invoice_id}/approve-complete",
    response_model=ApprovePartialCompleteResponse,
    tags=["Partial Reconciliation"],
    summary="Manually approve a partial invoice as complete settlement",
)
async def approve_partial_complete_endpoint(
    invoice_id: int,
    payload: Optional[ApprovePartialCompleteRequest] = None,
    request: Request = None,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Manually approve an invoice in partial payment status as complete and fully settled (paid)."""
    uid = get_user_id(current_user)
    header_cid = request.headers.get("X-Company-ID") if request else None
    target_cid = int(header_cid) if header_cid and str(header_cid).isdigit() else None
    notes = payload.notes if payload else None

    try:
        result = await approve_partial_complete(
            invoice_id=invoice_id,
            db=db,
            user_id=uid,
            company_id=target_cid,
            notes=notes,
        )
        return ApprovePartialCompleteResponse(**result)
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error("Error approving partial invoice as complete: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to approve partial invoice #{invoice_id} as complete: {str(exc)}",
        )


@router.get(
    "/api/partial-matching/settings",
    response_model=PartialSettingsResponse,
    tags=["Partial Reconciliation"],
    summary="Get user-configured auto-approval threshold for partial payment shortfalls",
)
async def get_partial_settings_endpoint(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve user-configured threshold for auto-accepting partial invoice shortfalls."""
    uid = get_user_id(current_user)
    if not uid:
        return PartialSettingsResponse(partial_auto_accept_pct=None, partial_auto_accept_amount=None)

    user = await db.get(User, uid)
    if not user:
        return PartialSettingsResponse(partial_auto_accept_pct=None, partial_auto_accept_amount=None)

    return PartialSettingsResponse(
        partial_auto_accept_pct=user.partial_auto_accept_pct,
        partial_auto_accept_amount=user.partial_auto_accept_amount,
    )


@router.post(
    "/api/partial-matching/settings",
    response_model=PartialSettingsResponse,
    tags=["Partial Reconciliation"],
    summary="Save user-configured partial payment shortfall auto-acceptance limits (pct or amount)",
)
async def update_partial_settings_endpoint(
    payload: PartialSettingsUpdateRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Update user-configured shortfall limits for partial payment reconciliation.
    Only one limit (percentage or amount) should be active.
    """
    uid = get_user_id(current_user)
    if not uid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")

    user = await db.get(User, uid)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if payload.partial_auto_accept_pct is not None and payload.partial_auto_accept_pct > 0:
        user.partial_auto_accept_pct = round(payload.partial_auto_accept_pct, 2)
        user.partial_auto_accept_amount = None
    elif payload.partial_auto_accept_amount is not None and payload.partial_auto_accept_amount > 0:
        user.partial_auto_accept_amount = round(payload.partial_auto_accept_amount, 2)
        user.partial_auto_accept_pct = None
    else:
        user.partial_auto_accept_pct = None
        user.partial_auto_accept_amount = None

    await db.commit()
    await db.refresh(user)

    return PartialSettingsResponse(
        status="success",
        partial_auto_accept_pct=user.partial_auto_accept_pct,
        partial_auto_accept_amount=user.partial_auto_accept_amount,
        message="Partial payment auto-acceptance limits saved successfully.",
    )


@router.post(
    "/api/partial-matching/auto-approve-qualified",
    response_model=AutoApproveQualifiedPartialsResponse,
    tags=["Partial Reconciliation"],
    summary="Automatically approve all partial invoices meeting user configured shortfall limits",
)
async def auto_approve_qualified_partials_endpoint(
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Scan and automatically mark active partial payment invoices as PAID if they meet configured shortfall limits."""
    uid = get_user_id(current_user)
    if not uid:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")

    user = await db.get(User, uid)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    header_cid = request.headers.get("X-Company-ID")
    target_cid = int(header_cid) if header_cid and str(header_cid).isdigit() else None

    result = await auto_approve_qualified_partials(
        db=db,
        user=user,
        company_id=target_cid,
    )
    return AutoApproveQualifiedPartialsResponse(**result)


