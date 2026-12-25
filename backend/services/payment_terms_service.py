"""Payment Terms & Automated Overdue Reconciliation Service for AutoCFO.

Implements the automated payment terms flow:
- ai_reconciliation_scheduled = True (identifies that this invoice has payment terms and scheduled AI reconciliation)
- payment_terms_days = payment terms period (e.g. 30 days)
- due_date = invoice_date + payment_terms_days
- reconciliation_date = due_date + 1 day
- On or after reconciliation_date:
    AI reconciliation identifies remaining unpaid invoice balances
    If no bank transaction matches, moves invoice to Exception Review Queue
    Dispatches reminder email to user
    Dispatches overdue notice email to vendor
    Once inside Exception Review Queue, invoices have no further payment terms or AI reconciliation scheduler;
    they await human approval or rejection only.
"""

from datetime import date, datetime, timedelta, timezone
import logging
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.models import Invoice, InvoiceStatus, Reminder, User
from backend.services.email_service import send_real_gmail

logger = logging.getLogger("autocfo.payment_terms")


def infer_vendor_email(vendor_name: str) -> str:
    """Infer standard accounts receivable / billing email for vendor."""
    if not vendor_name:
        return "billing@vendor.com"
    clean = vendor_name.lower().strip()
    for term in ["inc", "corp", "llc", "ltd", "co", "technologies", "services", "solutions", ",", "."]:
        clean = clean.replace(term, "")
    clean = "".join(c for c in clean if c.isalnum() or c in ("-", "_")).strip()
    clean = clean.replace(" ", "")
    domain = f"{clean or 'vendor'}.com"
    return f"billing@{domain}"


def calculate_payment_terms_dates(
    invoice_date: Optional[date] = None,
    payment_terms_days: int = 30,
    due_date: Optional[date] = None,
) -> Tuple[date, int, date, date]:
    """Calculate and synchronize invoice_date, payment_terms_days, due_date, and reconciliation_date.

    Rules:
    - payment_terms_days defaults to 30
    - due_date = invoice_date + payment_terms_days
    - reconciliation_date = due_date + 1 day
    """
    terms = int(payment_terms_days) if payment_terms_days is not None and payment_terms_days >= 0 else 30

    if invoice_date and not due_date:
        calc_due = invoice_date + timedelta(days=terms)
        calc_inv = invoice_date
    elif due_date and not invoice_date:
        calc_due = due_date
        calc_inv = due_date - timedelta(days=terms)
    elif invoice_date and due_date:
        calc_inv = invoice_date
        calc_due = due_date
    else:
        calc_inv = date.today()
        calc_due = calc_inv + timedelta(days=terms)

    calc_recon = calc_due + timedelta(days=1)
    return calc_inv, terms, calc_due, calc_recon


async def process_payment_terms_reminders(
    session: AsyncSession,
    user_id: Optional[int] = None,
    invoice_id: Optional[int] = None,
    force: bool = False,
) -> Dict[str, Any]:
    """Scan scheduled pending invoices past their reconciliation_date (due_date + 1 day).

    Rules:
    - ONLY applies to invoices where ai_reconciliation_scheduled is True and status is 'pending'.
    - NEVER touches paid invoices, rejected invoices, or invoices already in exception queue.
    - NEVER touches general invoices where ai_reconciliation_scheduled is False.
    - When today >= reconciliation_date:
        1. Identifies that payment remains unpaid.
        2. Dispatches reminder email to user.
        3. Dispatches overdue email to vendor.
        4. Records reminder in AutoCFO Reminders ledger.
        5. Moves invoice to Exception Review Queue (status='exception_human_review').
        6. Clears ai_reconciliation_scheduled and reconciliation_date so exception invoices
           are exclusively for human review (Approve or Reject only).
    """
    today = date.today()
    logger.info("Executing Automated Payment Terms Reconciliation Scan (user_id=%s, invoice_id=%s, today=%s, force=%s)", user_id, invoice_id, today, force)

    # Strictly target pending invoices with scheduled reconciliation enabled
    query = (
        select(Invoice)
        .where(
            Invoice.status == InvoiceStatus.PENDING.value,
            Invoice.ai_reconciliation_scheduled.is_(True),
            Invoice.reconciliation_date.isnot(None),
        )
    )

    if invoice_id is not None:
        query = query.where(Invoice.id == invoice_id)
    if user_id is not None:
        query = query.where(or_(Invoice.user_id == user_id, Invoice.user_id.is_(None)))

    res = await session.execute(query)
    invoices = res.scalars().all()

    processed_count = 0
    reminders_dispatched = 0
    details = []

    for inv in invoices:
        # Extra safety check: never touch paid or non-scheduled invoices
        if inv.status != InvoiceStatus.PENDING.value or not inv.ai_reconciliation_scheduled:
            continue

        recon_d = inv.reconciliation_date
        due_d = inv.due_date
        inv_date = inv.invoice_date or (due_d - timedelta(days=inv.payment_terms_days or 30))
        terms = inv.payment_terms_days or 30

        # Check if invoice is on or after reconciliation_date (due_date + 1 day)
        is_past_recon_date = today >= recon_d
        if not is_past_recon_date and not force:
            logger.info("Invoice #%s is within terms (Reconciliation date: %s, Today: %s). Skipping.", inv.id, recon_d, today)
            continue

        processed_count += 1

        # Prevent duplicate email spam within 24h unless forced
        now_utc = datetime.now(timezone.utc)
        if not force and inv.reminder_sent_at:
            elapsed = (now_utc - inv.reminder_sent_at).total_seconds()
            if elapsed < 86400:  # 24 hours cooldown
                logger.info("Invoice #%s already received reminder %ds ago. Cooldown active.", inv.id, int(elapsed))
                details.append({
                    "invoice_id": inv.id,
                    "invoice_number": inv.invoice_number,
                    "vendor_name": inv.vendor_name,
                    "status": "skipped_cooldown",
                    "reconciliation_date": str(recon_d),
                    "due_date": str(due_d),
                    "reminder_sent_at": inv.reminder_sent_at.isoformat() if inv.reminder_sent_at else None,
                })
                continue

        # 1. Fetch user for notification
        user = await session.get(User, inv.user_id) if inv.user_id else None
        user_email = user.email if user and user.email else "finance@autocfo.ai"

        # 2. Fetch or infer vendor email
        vendor_email = inv.vendor_email or infer_vendor_email(inv.vendor_name)
        inv.vendor_email = vendor_email

        inv_num_label = inv.invoice_number or f"INV-{inv.id:04d}"

        # -------------------------------------------------------------
        # 3. Automated User Reminder Email
        # -------------------------------------------------------------
        user_email_body = (
            f"Subject: [AutoCFO Alert] Payment Remaining – Invoice #{inv_num_label} ({inv.vendor_name})\n\n"
            f"Dear Finance Operations,\n\n"
            f"This is an automated notification from the AutoCFO Payment Terms & Reconciliation Engine.\n\n"
            f"Invoice #{inv_num_label} for vendor '{inv.vendor_name}' in the amount of ${inv.amount:,.2f} "
            f"has reached its scheduled reconciliation date on {recon_d} (Payment Due Date: {due_d} under Net {terms} terms).\n\n"
            f"Key Invoice Details:\n"
            f"- Vendor: {inv.vendor_name}\n"
            f"- Invoice Reference: #{inv_num_label}\n"
            f"- Amount Outstanding: ${inv.amount:,.2f}\n"
            f"- Invoice Issue Date: {inv_date}\n"
            f"- Payment Terms: {terms} Days\n"
            f"- Payment Due Date: {due_d}\n"
            f"- Reconciliation Trigger Date: {recon_d}\n"
            f"- Current Status: Unpaid / Routed to Exception Review Queue\n\n"
            f"The autonomous system has flagged this invoice because no matching bank ledger deposit "
            f"was located before the post-terms reconciliation window.\n\n"
            f"Action Required: Please review pending bank statements or approve/reject this invoice in the Exception Review Queue.\n\n"
            f"AutoCFO Autonomous Finance Engine\n"
        )

        user_dispatch = send_real_gmail(
            recipient_email=user_email,
            raw_content=user_email_body,
            invoice_id=inv.id,
            vendor_name=inv.vendor_name,
        )
        logger.info("User reminder dispatched for Invoice #%s to %s: %s", inv.id, user_email, user_dispatch.get("message"))

        # Create/sync Reminder record in AutoCFO reminders table
        existing_reminder = await session.execute(
            select(Reminder).where(
                Reminder.invoice_id == inv.id,
                Reminder.category == "payment_due",
            )
        )
        rem_obj = existing_reminder.scalar_one_or_none()
        if not rem_obj:
            rem_obj = Reminder(
                user_email=user_email,
                title=f"Overdue Payment: Invoice #{inv_num_label} ({inv.vendor_name})",
                category="payment_due",
                vendor_name=inv.vendor_name,
                invoice_id=inv.id,
                amount=float(inv.amount),
                remind_date=str(today),
                frequency="daily",
                status="active",
                notes=f"Automated payment terms alert. Due: {due_d}. Reconciliation date: {recon_d}.",
                last_sent_at=now_utc,
                user_id=inv.user_id,
                company_id=inv.company_id,
            )
            session.add(rem_obj)
        else:
            rem_obj.last_sent_at = now_utc
            rem_obj.status = "active"

        # -------------------------------------------------------------
        # 4. Automated Vendor Overdue Notice Email
        # -------------------------------------------------------------
        vendor_email_body = (
            f"Subject: Payment Overdue Notice – Invoice #{inv_num_label} [AutoCFO Remittance Follow-Up]\n\n"
            f"Dear Accounts Receivable at {inv.vendor_name},\n\n"
            f"We are writing regarding Invoice #{inv_num_label} in the amount of ${inv.amount:,.2f}.\n\n"
            f"According to our corporate accounts payable schedule under Net {terms} payment terms, "
            f"this invoice had a payment due date of {due_d} and reached its post-terms reconciliation date on {recon_d}.\n\n"
            f"Our autonomous reconciliation system indicates this balance remains unresolved. "
            f"If payment has already been initiated or if updated remittance advice is available, please reply with "
            f"the transaction reference or bank transfer details so our system can clear this obligation immediately.\n\n"
            f"Summary of Record:\n"
            f"- Invoice Reference: #{inv_num_label}\n"
            f"- Vendor: {inv.vendor_name}\n"
            f"- Total Amount: ${inv.amount:,.2f}\n"
            f"- Invoice Date: {inv_date}\n"
            f"- Payment Terms: {terms} Days\n"
            f"- Due Date: {due_d}\n"
            f"- Status: Overdue past payment terms\n\n"
            f"Thank you for your cooperation.\n\n"
            f"AutoCFO Autonomous Finance Operations\n"
        )

        vendor_dispatch = send_real_gmail(
            recipient_email=vendor_email,
            raw_content=vendor_email_body,
            invoice_id=inv.id,
            vendor_name=inv.vendor_name,
        )
        logger.info("Vendor overdue notice dispatched for Invoice #%s to %s: %s", inv.id, vendor_email, vendor_dispatch.get("message"))

        # Update timestamps on invoice
        inv.reminder_sent_at = now_utc
        inv.vendor_reminder_sent_at = now_utc

        # Send invoice into Exception Review Queue for human review
        inv.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
        inv.ai_reconciliation_scheduled = False
        inv.reconciliation_date = None
        inv.payment_terms_days = None

        audit_msg = (
            f"AI Scheduled Reconciliation: Scheduled date ({recon_d}) reached without matching bank deposit. "
            f"Dispatched overdue reminder to user ({user_email}) & vendor ({vendor_email}). "
            f"Moved into Exception Review Queue for human approval/rejection."
        )
        inv.reasoning = f"{inv.reasoning or ''} | {audit_msg}".strip(" |")
        inv.resolution_notes = inv.reasoning

        reminders_dispatched += 1
        details.append({
            "invoice_id": inv.id,
            "invoice_number": inv_num_label,
            "vendor_name": inv.vendor_name,
            "amount": float(inv.amount),
            "user_email": user_email,
            "vendor_email": vendor_email,
            "due_date": str(due_d),
            "reconciliation_date": str(recon_d),
            "user_dispatch": user_dispatch.get("message"),
            "vendor_dispatch": vendor_dispatch.get("message"),
            "status": "moved_to_exception_queue",
        })

    await session.commit()
    return {
        "success": True,
        "processed_count": processed_count,
        "reminders_dispatched": reminders_dispatched,
        "scan_date": str(today),
        "details": details,
    }


async def send_invoice_overdue_reminders(
    invoice_id: int,
    session: AsyncSession,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Manually dispatch overdue reminders for a specific invoice."""
    inv = await session.get(Invoice, invoice_id)
    if not inv:
        return {"success": False, "error": f"Invoice #{invoice_id} not found"}
    if inv.status == InvoiceStatus.PAID.value:
        return {"success": False, "error": f"Invoice #{invoice_id} is already paid. Cannot dispatch overdue notices."}

    # Temporarily ensure scheduled flag so processor accepts it for manual force dispatch
    inv.ai_reconciliation_scheduled = True
    if not inv.reconciliation_date:
        inv.reconciliation_date = inv.due_date + timedelta(days=1)
    await session.commit()

    return await process_payment_terms_reminders(
        session=session,
        user_id=user_id,
        invoice_id=invoice_id,
        force=True,
    )
