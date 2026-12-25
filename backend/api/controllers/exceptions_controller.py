"""backend/api/controllers/exceptions_controller.py - Human-in-the-loop exception review, manual resolution & email drafts."""

import json
import logging
import re
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import and_, func, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from backend.services.vendor_email import generate_vendor_exception_email, infer_vendor_email
from backend.api.company_scope import selected_company
from backend.reconciliation.storage import free_payments, scoped
from backend.reconciliation.identity import merchant, name, explicit_conflict
from backend.core.auth import get_current_user, get_user_id, verify_clerk_token
from backend.services.billing_service import require_feature
from backend.db.database import get_db
from backend.services.email_service import send_real_gmail
from backend.db.models import BankLedger, Company, Invoice, InvoiceStatus, Reminder, User
from backend.reconciliation.partial_reconciler import (
    accept_partial_match,
    compute_acronym,
    extract_vendor_tokens,
    get_invoice_already_paid,
    is_transaction_relevant,
    normalize_vendor_name,
)
from backend.services.rbac_service import get_active_company, log_audit_event
from backend.api.schemas import (
    AcceptExceptionPartialMatchRequest,
    AcceptExceptionPartialMatchResponse,
    GenerateVendorEmailResponse,
    InvoiceResponse,
    ResolveExceptionRequest,
    SendVendorEmailRequest,
    SendVendorEmailResponse,
)

logger = logging.getLogger('autocfo.controllers.exceptions')

router = APIRouter(tags=['Exceptions & Human Review'])

# Human-in-the-Loop Exceptions Endpoints
# ---------------------------------------------------------
@router.get(
    "/api/exceptions/",
    response_model=List[InvoiceResponse],
    tags=["Exceptions & Human Review"],
    summary="Fetch all invoices requiring human review",
)
async def get_exceptions(
    request: Request,
    skip: int = Query(0, ge=0),
    limit: int = Query(2000, ge=1, le=10000),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Fetch all invoices currently in 'exception_human_review' status.

    Consumed by the React frontend dashboard for CFO / human intervention.
    """
    uid = get_user_id(current_user)
    company = await selected_company(request, db, uid)
    scope = and_(Invoice.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
                 Invoice.user_id == uid, Invoice.company_id == company)

    query = (
        select(Invoice)
        .where(scope)
        .order_by(Invoice.due_date.asc(), Invoice.id.asc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(query)
    exceptions = result.scalars().all()
    logger.info("Retrieved %d exception(s) for human review (user_id=%s).", len(exceptions), uid)
    return exceptions


@router.post(
    "/api/exceptions/{invoice_id}/resolve",
    response_model=InvoiceResponse,
    tags=["Exceptions & Human Review"],
    summary="Manually resolve an exception invoice (paid or rejected)",
)
async def resolve_exception(
    request: Request,
    invoice_id: int,
    payload: ResolveExceptionRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Allow a human operator to review and resolve an invoice exception.

    Updates the invoice status to either 'paid' or 'rejected' with human review notes.
    """
    uid = get_user_id(current_user)
    company = await selected_company(request, db, uid)
    invoice = await db.scalar(select(Invoice).where(
        Invoice.id == invoice_id, scoped(Invoice, uid, company)).with_for_update())
    if not invoice:
        raise HTTPException(404, "Invoice not found")
    if invoice.status != InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value:
        raise HTTPException(409, "Only invoices awaiting review can be resolved here")

    # Validate target status
    target_status = payload.action
    if target_status not in (InvoiceStatus.PAID.value, InvoiceStatus.REJECTED.value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid action '{target_status}'. Must be 'paid' or 'rejected'.",
        )

    # Cross-check 1: Check if invoice is already marked as PAID
    if target_status == InvoiceStatus.PAID.value and invoice.status == InvoiceStatus.PAID.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invoice #{invoice.id} ({invoice.invoice_number or 'INV-' + str(invoice.id)}) is already marked as PAID. Cannot re-approve an already paid invoice.",
        )

    previous_status = invoice.status
    invoice.status = target_status
    invoice.ai_reconciliation_scheduled = False
    invoice.reconciliation_date = None
    invoice.payment_terms_days = None

    # Clean up stale "not found" or error fragments from resolution notes and reasoning
    if invoice.resolution_notes:
        invoice.resolution_notes = re.sub(r"Invoice\s*#?\d+\s*not found\.?", "", invoice.resolution_notes, flags=re.IGNORECASE).strip()
    if invoice.reasoning:
        invoice.reasoning = re.sub(r"Invoice\s*#?\d+\s*not found\.?", "", invoice.reasoning, flags=re.IGNORECASE).strip()

    # Record human intervention trail
    resolution_text = f"Human Review ({target_status.upper()})"
    if payload.notes:
        resolution_text += f": {payload.notes.strip()}"
    if invoice.resolution_notes:
        invoice.resolution_notes = f"{invoice.resolution_notes} | {resolution_text}"
    else:
        invoice.resolution_notes = resolution_text

    # Reconcile or release corresponding bank ledger transaction(s)
    if target_status == InvoiceStatus.PAID.value:
        candidate_ids: List[int] = []
        if payload.ledger_ids:
            candidate_ids = [int(lid) for lid in payload.ledger_ids if isinstance(lid, int) or str(lid).isdigit()]
        elif payload.ledger_id:
            candidate_ids = [int(payload.ledger_id)]
        elif invoice.matched_ledger_id:
            candidate_ids = [invoice.matched_ledger_id]
        # Cross-check 2: Anti-Double-Spend and Reference Mismatch Guard
        ledger_ids_to_match: List[int] = []
        conflicts: List[str] = []
        inv_num_clean = re.sub(r"[\s\-_#]+", "-", (invoice.invoice_number or "").upper()).strip("-")
        inv_tag = f"INV-{invoice.id}"

        for cid in sorted(set(candidate_ids)):
            l_entry = await db.scalar(select(BankLedger).where(
                BankLedger.id == cid, scoped(BankLedger, uid, company)).with_for_update())
            if not l_entry:
                raise HTTPException(404, "Bank transaction not found")

            # Anti-Double-Spend Guard: Check if transaction is ALREADY matched to ANOTHER invoice
            if (l_entry.is_matched or l_entry.matched_invoice_id is not None) and l_entry.matched_invoice_id != invoice.id:
                conflicts.append(
                    f"Bank Ledger #{l_entry.id} (${l_entry.received_amount:,.2f}) is already matched to Invoice #{l_entry.matched_invoice_id}"
                )
                continue

            # Reference Mismatch Guard: Check if bank memo explicitly mentions a different invoice
            memo_match = re.search(r"\b(inv(?:oice)?[\s\-_#]*[a-z0-9\-_]+)\b", l_entry.description or "", re.IGNORECASE)
            if memo_match:
                memo_ref = re.sub(r"[\s\-_#]+", "-", memo_match.group(1).upper()).strip("-")
                # Compare extracting numeric digits or base tokens so SPLIT-INV-3092 matches INV-3092
                inv_digits = re.findall(r"\d+", inv_num_clean)
                memo_digits = re.findall(r"\d+", memo_ref)
                digits_match = bool(inv_digits and memo_digits and set(inv_digits) & set(memo_digits))
                if inv_num_clean and memo_ref != inv_num_clean and memo_ref != inv_tag and not digits_match:
                    conflicts.append(
                        f"Bank Ledger #{l_entry.id} memo specifies '{memo_ref}', which does not match Invoice #{invoice.id} ('{invoice.invoice_number}')"
                    )
                    continue

            ledger_ids_to_match.append(cid)

        if conflicts:
            conflict_msg = "; ".join(conflicts)
            logger.warning("Approval blocked for Invoice #%d due to transaction conflicts: %s", invoice.id, conflict_msg)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Cannot approve Invoice #{invoice.id}: {conflict_msg}. A bank transaction cannot be matched to multiple invoices.",
            )

        if ledger_ids_to_match:
            for lid in ledger_ids_to_match:
                led_rec = await db.get(BankLedger, lid)
                if led_rec:
                    led_rec.is_matched = True
                    led_rec.matched_invoice_id = invoice.id
            invoice.matched_ledger_id = ledger_ids_to_match[0]
            if len(ledger_ids_to_match) > 1:
                invoice.matched_ledger_ids = json.dumps(ledger_ids_to_match)
    elif target_status == InvoiceStatus.REJECTED.value:
        if invoice.matched_ledger_id:
            old_led = await db.get(BankLedger, invoice.matched_ledger_id)
            if old_led and old_led.matched_invoice_id == invoice.id:
                old_led.is_matched = False
                old_led.matched_invoice_id = None
            invoice.matched_ledger_id = None
        if invoice.matched_ledger_ids:
            try:
                lids = json.loads(invoice.matched_ledger_ids)
                for lid in lids:
                    old_led = await db.get(BankLedger, lid)
                    if old_led and old_led.matched_invoice_id == invoice.id:
                        old_led.is_matched = False
                        old_led.matched_invoice_id = None
            except Exception:
                pass
            invoice.matched_ledger_ids = None

    await db.commit()
    await db.refresh(invoice)

    logger.info(
        "Resolved Invoice #%d from '%s' to '%s' by human review (user_id=%s).",
        invoice.id,
        previous_status,
        target_status,
        uid,
    )
    return invoice


@router.post(
    "/api/exceptions/{invoice_id}/accept-partial-match",
    response_model=AcceptExceptionPartialMatchResponse,
    tags=["Exceptions & Human Review", "Partial Reconciliation"],
    summary="Accept an exception invoice as a partial payment match with outstanding balance",
)
async def accept_exception_partial_match(
    request: Request,
    invoice_id: int,
    payload: Optional[AcceptExceptionPartialMatchRequest] = None,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Accept an exception invoice as a partial match:
    - Finds or credits available candidate bank transaction(s)
    - Crucially leaves the invoice active with an outstanding balance (NOT marked paid)
    - Cleans up old error notes and records a detailed audit trail
    - Invoices with active partial balances immediately show up in Active Invoices with Outstanding Partial Balances
    """
    uid = get_user_id(current_user)
    company = await selected_company(request, db, uid)
    invoice = await db.scalar(select(Invoice).where(
        Invoice.id == invoice_id, scoped(Invoice, uid, company)).with_for_update())
    if not invoice:
        raise HTTPException(404, "Invoice not found")
    if invoice.status != InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value:
        raise HTTPException(409, "Only invoices awaiting review can be resolved here")

    custom_notes = payload.custom_notes if payload else None
    target_ledger_id = payload.ledger_id if payload else None

    already_paid, existing_ids = await get_invoice_already_paid(invoice, db)
    inv_amt = round(invoice.amount, 2)
    query = free_payments(uid, company).where(BankLedger.received_amount < inv_amt - already_paid)
    if target_ledger_id:
        query = query.where(BankLedger.id == target_ledger_id)
    rows = await db.scalars(query.order_by(BankLedger.id).with_for_update())
    chosen_ledgers = [row for row in rows if not explicit_conflict(invoice, row)
                      and (target_ledger_id or (merchant(row.description) and merchant(row.description) == name(invoice.vendor_name)))]
    if len(chosen_ledgers) != 1:
        raise HTTPException(409, "Select one eligible bank receipt in Partial Matching.")
    ledger = chosen_ledgers[0]
    total_paid = round(already_paid + ledger.received_amount, 2)
    remaining_balance = round(inv_amt - total_paid, 2)
    if remaining_balance <= 0:
        raise HTTPException(409, "This receipt would close the invoice.")
    ledger.is_matched = True
    ledger.matched_invoice_id = invoice.id
    new_linked_ids = [*existing_ids, ledger.id]
    invoice.status = InvoiceStatus.PARTIAL_PAYMENT.value
    invoice.ai_reconciliation_scheduled = False
    invoice.reconciliation_date = None
    invoice.payment_terms_days = None
    invoice.matched_ledger_id = chosen_ledgers[0].id
    invoice.matched_ledger_ids = json.dumps(new_linked_ids)

    # REMOVE / REPLACE OLD REASON NOTE:
    today_str = date.today().isoformat()
    chosen_ids_str = ", ".join(f"#{l.id}" for l in chosen_ledgers)
    note_details = f"Partial match accepted by CFO on {today_str}: Credited transaction(s) {chosen_ids_str} totaling ${total_paid:,.2f} towards Invoice #{invoice.id}. Outstanding remainder: ${remaining_balance:,.2f} under active tracking."
    if custom_notes:
        note_details += f" | CFO Note: {custom_notes.strip()}"
    invoice.resolution_notes = "\n".join(filter(None, [invoice.resolution_notes, note_details]))
    invoice.reasoning = f"Partial match accepted: Received ${total_paid:,.2f} of ${inv_amt:,.2f}. Outstanding balance of ${remaining_balance:,.2f} pending."

    # Create/update Reminder for the outstanding remainder
    rem_title = f"Remaining Balance Due: ${remaining_balance:,.2f} for {invoice.vendor_name} (Invoice #{invoice.invoice_number or invoice.id})"
    reminder_uid = None
    cand_uid = invoice.user_id or uid
    if cand_uid:
        u_res = await db.execute(select(User).where(User.id == cand_uid))
        if u_res.scalar_one_or_none():
            reminder_uid = cand_uid

    new_reminder = Reminder(
        user_email=(current_user or {}).get("email") or "cfo@synaptifi.com",
        title=rem_title,
        category="payment_due",
        vendor_name=invoice.vendor_name,
        invoice_id=invoice.id,
        amount=remaining_balance,
        remind_date=str(invoice.due_date),
        frequency="once",
        status="active",
        notes=note_details,
        user_id=reminder_uid,
        company_id=invoice.company_id,
    )
    db.add(new_reminder)

    await db.commit()
    await db.refresh(invoice)

    logger.info(
        "Invoice #%d accepted as partial match: paid=$%.2f, remaining=$%.2f, linked=%s",
        invoice.id,
        total_paid,
        remaining_balance,
        new_linked_ids,
    )

    return AcceptExceptionPartialMatchResponse(
        success=True,
        invoice_id=invoice.id,
        invoice_number=invoice.invoice_number or f"INV-{invoice.id:04d}",
        vendor_name=invoice.vendor_name,
        total_amount=float(invoice.amount),
        already_paid=total_paid,
        remaining_balance=remaining_balance,
        matched_ledger_ids=new_linked_ids,
        status=invoice.status,
        message=f"Partial match accepted for Invoice #{invoice.id}. Outstanding balance of ${remaining_balance:,.2f} is now tracked in Active Invoices with Outstanding Partial Balances.",
    )

@router.post(
    "/api/exceptions/{invoice_id}/generate-email",
    response_model=GenerateVendorEmailResponse,
    tags=["Exceptions & Human Review"],
    summary="Generate on-demand vendor follow-up email draft using AI",
)
async def generate_exception_email_draft(
    request: Request,
    invoice_id: int,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Generates an intelligent vendor follow-up email draft on demand when requested by a human reviewer.

    - Called ONLY when the user clicks 'Review Email' in the UI (or requests draft regeneration).
    - Uses the AI agent (Fireworks LLM or clean template fallback) to compose a personalized, professional notice.
    - Saves the generated draft to `invoice.draft_email_content` and ensures `vendor_email` is set.
    """
    uid = get_user_id(current_user)
    company = await selected_company(request, db, uid)
    query = select(Invoice).where(Invoice.id == invoice_id, scoped(Invoice, uid, company))
    result = await db.execute(query)
    invoice = result.scalar_one_or_none()

    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice #{invoice_id} not found.",
        )

    # Resolve recipient email if not already set
    if not invoice.vendor_email:
        invoice.vendor_email = infer_vendor_email(invoice.vendor_name)

    # Determine received amount if matched ledger exists
    received_amt = None
    if invoice.matched_ledger_id:
        ledger = await db.get(BankLedger, invoice.matched_ledger_id)
        if ledger:
            received_amt = float(ledger.received_amount)

    # Call AI agent to generate dynamic exception email
    reasoning_text = invoice.reasoning or invoice.resolution_notes or "Discrepancy flagged during reconciliation."
    email_content = await generate_vendor_exception_email(
        vendor_name=invoice.vendor_name,
        invoice_amount=float(invoice.amount),
        received_amount=received_amt,
        reasoning=reasoning_text,
        due_date=str(invoice.due_date) if invoice.due_date else None,
        invoice_id=invoice.id,
    )

    invoice.draft_email_content = email_content
    await db.commit()
    await db.refresh(invoice)

    logger.info("Generated on-demand AI email draft for Invoice #%d (%s) (user_id=%s).", invoice_id, invoice.vendor_name, uid)

    return GenerateVendorEmailResponse(
        invoice_id=invoice.id,
        vendor_name=invoice.vendor_name,
        vendor_email=invoice.vendor_email,
        draft_email_content=email_content,
    )


@router.post(
    "/api/exceptions/{invoice_id}/send-email",
    response_model=SendVendorEmailResponse,
    status_code=status.HTTP_200_OK,
    tags=["Exceptions & Human Review"],
    summary="Dispatch autonomous vendor follow-up email via Gmail SMTP",
)
async def send_vendor_email(
    request: Request,
    invoice_id: int,
    payload: Optional[SendVendorEmailRequest] = None,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
    _feat_guard: User = Depends(require_feature("email_service")),
):
    """Sends a polite, professional discrepancy follow-up email to the vendor.

    - Uses real Gmail SMTP if configured (`gmail` and `gmail_secret` in .env),
      or gracefully logs simulated delivery if credentials are unconfigured.
    - Updates recipient email and draft body if edited by the reviewer.
    - If `draft_email_content` is missing, dynamically generates it using the AI Agent.
    - Records audit trail in resolution notes and returns 200 OK.
    """
    uid = get_user_id(current_user)
    company = await selected_company(request, db, uid)
    query = select(Invoice).where(Invoice.id == invoice_id, scoped(Invoice, uid, company))
    result = await db.execute(query)
    invoice = result.scalar_one_or_none()

    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice #{invoice_id} not found.",
        )

    # 1. Update vendor email if provided, or derive fallback
    recipient = (payload.vendor_email.strip() if payload and payload.vendor_email and payload.vendor_email.strip() else None) or invoice.vendor_email
    if not recipient:
        recipient = infer_vendor_email(invoice.vendor_name)
    invoice.vendor_email = recipient

    # 2. Update draft email content if provided, or generate if missing
    email_body = (payload.email_content.strip() if payload and payload.email_content and payload.email_content.strip() else None) or invoice.draft_email_content
    if not email_body:
        email_body = await generate_vendor_exception_email(
            vendor_name=invoice.vendor_name,
            invoice_amount=float(invoice.amount),
            received_amount=0.0,
            reasoning=invoice.reasoning or invoice.resolution_notes or "Discrepancy flagged during reconciliation.",
            due_date=str(invoice.due_date) if invoice.due_date else None,
            invoice_id=invoice.id,
        )
    invoice.draft_email_content = email_body

    # 3. Dispatch real email via Gmail SMTP (or fallback gracefully to simulated)
    timestamp_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC")
    try:
        dispatch_result = send_real_gmail(
            recipient_email=recipient,
            raw_content=email_body,
            invoice_id=invoice.id,
            vendor_name=invoice.vendor_name,
        )
    except Exception as exc:
        logger.error("Failed to send real Gmail to %s: %s", recipient, exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to dispatch email via Gmail: {str(exc)}",
        )

    # 4. Record follow-up audit trail
    mode_tag = "Live Gmail" if dispatch_result.get("is_real_email") else "Simulated"
    sender_tag = dispatch_result.get("sender_email") or "system"
    dispatch_note = f"Follow-up email dispatched via {mode_tag} ({sender_tag}) to {recipient} at {timestamp_str}"
    if invoice.resolution_notes:
        invoice.resolution_notes = f"{invoice.resolution_notes} | {dispatch_note}"
    else:
        invoice.resolution_notes = dispatch_note

    await db.commit()
    await db.refresh(invoice)

    return SendVendorEmailResponse(
        status="success",
        message=dispatch_result.get("message", f"Vendor follow-up email successfully dispatched to {recipient}."),
        invoice_id=invoice.id,
        vendor_email=recipient,
        email_content=email_body,
        is_real_email=dispatch_result.get("is_real_email", False),
        sender_email=dispatch_result.get("sender_email"),
    )


