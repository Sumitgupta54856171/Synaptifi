"""controllers/reconciliation_controller.py - AI agent reconciliation, multi-match split payments, and partial matching."""

import logging
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from agent import AgentState, agent_graph, run_autonomous_agent
from auth import get_current_user, get_user_id, verify_clerk_token
from billing_service import require_feature
from database import get_db
from email_service import is_gmail_configured, send_real_gmail
from models import BankLedger, Company, Invoice, InvoiceStatus, User
from multi_reconciler import apply_multi_match, find_multi_matches_for_invoices
from partial_reconciler import (
    accept_partial_match,
    get_partial_matching_stats,
    reject_partial_match,
    scan_partial_matches,
)
from rbac_service import get_active_company, log_audit_event
from reconciliation_auditor import audit_user_reconciliation, resolve_duplicate_matches_for_user
from schemas import (
    AcceptPartialMatchRequest,
    AgentSummaryResponse,
    ApplyMultiMatchRequest,
    ApplyMultiMatchResponse,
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


