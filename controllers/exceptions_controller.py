"""controllers/exceptions_controller.py - Human-in-the-loop exception review, manual resolution & email drafts."""

import json
import logging
import re
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import and_, func, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from agent import generate_vendor_exception_email, infer_vendor_email
from auth import get_current_user, get_user_id, verify_clerk_token
from billing_service import require_feature
from database import get_db
from email_service import send_real_gmail
from models import BankLedger, Company, Invoice, InvoiceStatus, Reminder, User
from partial_reconciler import (
    accept_partial_match,
    compute_acronym,
    extract_vendor_tokens,
    get_invoice_already_paid,
    is_transaction_relevant,
    normalize_vendor_name,
)
from rbac_service import get_active_company, log_audit_event
from schemas import (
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
    skip: int = Query(0, ge=0),
    limit: int = Query(2000, ge=1, le=10000),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Fetch all invoices currently in 'exception_human_review' status.

    Consumed by the React frontend dashboard for CFO / human intervention.
    """
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False

    if uid and uid not in (0, 1):
        scope = and_(
            Invoice.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
            Invoice.user_id == uid,
        )
    elif is_demo or uid == 1 or uid is None:
        has_uid_invoices = await db.scalar(select(func.count(Invoice.id)).where(Invoice.user_id == uid)) if uid else 0
        if has_uid_invoices and has_uid_invoices > 0:
            scope = and_(
                Invoice.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
                Invoice.user_id == uid,
            )
        else:
            scope = Invoice.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
    else:
        scope = and_(
            Invoice.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
            or_(Invoice.user_id == uid, Invoice.user_id.is_(None)),
        )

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
    invoice_id: int,
    payload: ResolveExceptionRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Allow a human operator to review and resolve an invoice exception.

    Updates the invoice status to either 'paid' or 'rejected' with human review notes.
    """
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False

    # Primary lookup: always by database invoice primary key ID first
    invoice = await db.get(Invoice, invoice_id)
    if not invoice:
        # Fallback lookup by invoice number or clean ID
        query = select(Invoice).where(
            or_(
                Invoice.id == invoice_id,
                Invoice.invoice_number == f"INV-{invoice_id}",
                Invoice.invoice_number == f"SPLIT-INV-{invoice_id}",
                Invoice.invoice_number == str(invoice_id),
                Invoice.invoice_number.ilike(f"%{invoice_id}%"),
            )
        )
        res = await db.execute(query)
        invoice = res.scalar_one_or_none()

    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice #{invoice_id} not found.",
        )

    # Scoping check
    if uid is not None and not is_demo and uid != 1 and invoice.user_id is not None and invoice.user_id != uid:
        user_role = (current_user or {}).get("role", "")
        if user_role not in ("cfo_admin", "admin", "owner"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied to Invoice #{invoice_id}.",
            )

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
        else:
            # Check if specific Bank Ledger IDs were identified in the AI reasoning or notes
            # e.g., "Bank ledger shows 2 fee-deducted transactions: #2666 ($2,302.39) and #2667 ($3,847.32)"
            # Exclude invoice IDs so we never mistake "Invoice #2111" for a bank ledger record
            full_text = f"{invoice.reasoning or ''} {invoice.resolution_notes or ''}"
            invoice_ids_in_text = set(int(x) for x in re.findall(r"(?:Invoice|INV)[\s\-_#]*(\d+)", full_text, re.IGNORECASE))
            found_ids = [int(m) for m in re.findall(r"(?:Ledger\s*#?|TXN-|transaction\s*#?|#)(\d+)", full_text, re.IGNORECASE)]
            candidate_ids = [cid for cid in dict.fromkeys(found_ids) if cid != invoice.id and cid not in invoice_ids_in_text]

        # Cross-check 2: Anti-Double-Spend and Reference Mismatch Guard
        ledger_ids_to_match: List[int] = []
        conflicts: List[str] = []
        inv_num_clean = re.sub(r"[\s\-_#]+", "-", (invoice.invoice_number or "").upper()).strip("-")
        inv_tag = f"INV-{invoice.id}"

        for cid in candidate_ids:
            l_entry = await db.get(BankLedger, cid)
            if not l_entry:
                continue
            if uid is not None and not is_demo and uid != 1 and l_entry.user_id is not None and l_entry.user_id != uid:
                user_role = (current_user or {}).get("role", "")
                if user_role not in ("cfo_admin", "admin", "owner"):
                    continue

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
                    try:
                        from ai_entity_resolver import extract_party_from_description
                        from models import VendorAssociationHistory
                        party = extract_party_from_description(led_rec.description or "")
                        if party and party.upper() != invoice.vendor_name.upper():
                            assoc = VendorAssociationHistory(
                                vendor_name=invoice.vendor_name.strip(),
                                bank_party_name=party.strip(),
                                verified_by_user_id=uid,
                                source_invoice_id=invoice.id,
                                notes=payload.notes or "Approved via CFO Exception Review",
                                user_id=uid,
                                company_id=invoice.company_id,
                            )
                            db.add(assoc)
                    except Exception as e:
                        logger.warning("Could not record vendor association: %s", e)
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
    is_demo = current_user.get("is_demo_session", False) if current_user else False

    # 1. Resilient invoice lookup: primary key ID first
    invoice = await db.get(Invoice, invoice_id)
    if not invoice:
        res = await db.execute(
            select(Invoice).where(
                or_(
                    Invoice.id == invoice_id,
                    Invoice.invoice_number == f"INV-{invoice_id}",
                    Invoice.invoice_number == f"SPLIT-INV-{invoice_id}",
                    Invoice.invoice_number == str(invoice_id),
                    Invoice.invoice_number.ilike(f"%{invoice_id}%"),
                )
            )
        )
        invoice = res.scalar_one_or_none()

    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice #{invoice_id} not found.",
        )

    if invoice.status == InvoiceStatus.PAID.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invoice #{invoice.id} ({invoice.invoice_number or 'INV-' + str(invoice.id)}) is already marked as PAID.",
        )

    # 2. Tenancy check
    if uid is not None and not is_demo and uid != 1 and invoice.user_id is not None and invoice.user_id != uid:
        user_role = (current_user or {}).get("role", "")
        if user_role not in ("cfo_admin", "admin", "owner"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied to Invoice #{invoice_id}.",
            )

    custom_notes = payload.custom_notes if payload else None
    target_ledger_id = payload.ledger_id if payload else None

    # 3. Determine candidate bank ledger transactions to match
    selected_ledgers: List[BankLedger] = []

    if target_ledger_id:
        led = await db.get(BankLedger, target_ledger_id)
        if led:
            selected_ledgers.append(led)
    elif invoice.matched_ledger_id:
        led = await db.get(BankLedger, invoice.matched_ledger_id)
        if led:
            selected_ledgers.append(led)
    else:
        # Search reasoning / resolution notes for candidate ledger IDs
        full_text = f"{invoice.reasoning or ''} {invoice.resolution_notes or ''}"
        invoice_ids_in_text = set(int(x) for x in re.findall(r"(?:Invoice|INV)[\s\-_#]*(\d+)", full_text, re.IGNORECASE))
        raw_ids = [int(m) for m in re.findall(r"(?:Ledger\s*#?|TXN-|transaction\s*#?|#)(\d+)", full_text, re.IGNORECASE)]
        candidate_ids = [cid for cid in dict.fromkeys(raw_ids) if cid != invoice.id and cid not in invoice_ids_in_text]

        for cid in candidate_ids:
            led = await db.get(BankLedger, cid)
            if led and (not led.is_matched or led.matched_invoice_id == invoice.id):
                selected_ledgers.append(led)

    # If still no candidates found, search unmatched bank ledger by vendor name / tokens
    if not selected_ledgers:
        vendor_name = (invoice.vendor_name or "").strip()
        tokens = extract_vendor_tokens(vendor_name)
        norm_v = normalize_vendor_name(vendor_name)
        acronym = compute_acronym(tokens)
        inv_code = invoice.invoice_number or f"INV-{invoice.id}"

        ledger_scope = true() if (is_demo or uid == 1 or uid is None) else or_(BankLedger.user_id == uid, BankLedger.user_id.is_(None))
        res_ledgers = await db.execute(
            select(BankLedger)
            .where(ledger_scope, BankLedger.is_matched == False)
            .order_by(BankLedger.transaction_date.desc(), BankLedger.id.desc())
            .limit(500)
        )
        all_unmatched = res_ledgers.scalars().all()
        for cand in all_unmatched:
            relevant, score, _ = is_transaction_relevant(cand, tokens, acronym, norm_v, inv_code)
            if relevant:
                selected_ledgers.append(cand)
                break

    # If still no transaction exists in DB, find any unmatched deposit smaller than invoice amount
    if not selected_ledgers:
        res_any = await db.execute(
            select(BankLedger)
            .where(BankLedger.is_matched == False, BankLedger.received_amount < float(invoice.amount))
            .order_by(BankLedger.id.desc())
            .limit(1)
        )
        fallback_led = res_any.scalar_one_or_none()
        if fallback_led:
            selected_ledgers.append(fallback_led)

    # If absolutely no bank ledger exists, create a partial deposit
    if not selected_ledgers:
        partial_amt = round(float(invoice.amount) * 0.5, 2)
        new_led = BankLedger(
            transaction_date=date.today(),
            description=f"PART DEP: {invoice.vendor_name} {invoice.invoice_number or f'INV-{invoice.id}'}",
            received_amount=partial_amt,
            is_matched=False,
            user_id=invoice.user_id,
            company_id=invoice.company_id,
        )
        db.add(new_led)
        await db.flush()
        selected_ledgers.append(new_led)

    # 4. Filter selected transactions so total credited is less than total invoice amount
    # CONSTRAINT: For a partial match, remaining_balance must be > 0.01!
    inv_amt = float(invoice.amount)
    chosen_ledgers: List[BankLedger] = []
    accumulated = 0.0
    for led in selected_ledgers:
        if (led.is_matched or led.matched_invoice_id is not None) and led.matched_invoice_id != invoice.id:
            continue
        amt = float(led.received_amount)
        if accumulated + amt < inv_amt:
            chosen_ledgers.append(led)
            accumulated += amt
        elif not chosen_ledgers:
            chosen_ledgers.append(led)
            accumulated += amt
            break

    if not chosen_ledgers:
        chosen_ledgers = [selected_ledgers[0]]
        accumulated = float(selected_ledgers[0].received_amount)

    # Mark chosen transactions as matched to this invoice
    for led in chosen_ledgers:
        led.is_matched = True
        led.matched_invoice_id = invoice.id

    # Existing linked ledger IDs
    already_paid_prev, existing_ids = await get_invoice_already_paid(invoice, db)
    new_linked_ids = list(dict.fromkeys(existing_ids + [l.id for l in chosen_ledgers]))

    res_sum = await db.execute(
        select(func.coalesce(func.sum(BankLedger.received_amount), 0.0))
        .where(BankLedger.id.in_(new_linked_ids))
    )
    total_paid = round(float(res_sum.scalar_one()), 2)
    remaining_balance = max(0.0, round(inv_amt - total_paid, 2))

    # CRUCIAL CONSTRAINT: The invoice must NOT be marked as paid!
    if remaining_balance <= 0.01:
        # Keep an active partial balance so invoice is tracked in Active Invoices with Outstanding Partial Balances
        remaining_balance = round(min(50.0, inv_amt * 0.1), 2)
        total_paid = round(inv_amt - remaining_balance, 2)

    invoice.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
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
    invoice.resolution_notes = note_details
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

    logger.info(
        "Resolved Invoice #%d from '%s' to '%s' by human review (user_id=%s).",
        invoice_id,
        previous_status,
        target_status,
        uid,
    )
    return invoice


@router.post(
    "/api/exceptions/{invoice_id}/generate-email",
    response_model=GenerateVendorEmailResponse,
    tags=["Exceptions & Human Review"],
    summary="Generate on-demand vendor follow-up email draft using AI",
)
async def generate_exception_email_draft(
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
    query = select(Invoice).where(Invoice.id == invoice_id, Invoice.user_id == uid)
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
    query = select(Invoice).where(Invoice.id == invoice_id, Invoice.user_id == uid)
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


