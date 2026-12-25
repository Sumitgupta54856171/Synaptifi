"""backend/api/controllers/alerts_reminders_controller.py - Invoice alerts, 48h escalation & payment reminders."""

import csv
import html
import io
import logging
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.services.vendor_email import infer_vendor_email
from backend.core.auth import get_current_user, get_user_id, verify_clerk_token
from backend.services.billing_service import require_feature
from backend.db.database import get_db
from backend.services.email_service import send_email_with_csv_attachment, send_real_gmail
from backend.db.models import Company, Invoice, InvoiceStatus, Reminder, User
from backend.api.schemas import (
    AlertIssueItem,
    AlertIssueListResponse,
    ReminderCreate,
    ReminderResponse,
    ReminderUpdate,
    ResolveExceptionRequest,
    SendAlertReportRequest,
    SendAlertReportResponse,
)

logger = logging.getLogger('autocfo.controllers.alerts_reminders')

router = APIRouter(tags=['Alerts & Reminders'])

# ---------------------------------------------------------
# Invoice Alerts, Issue Tracking & 48h Escalation Endpoints
# ---------------------------------------------------------
@router.get(
    "/api/alerts/issues",
    response_model=AlertIssueListResponse,
    tags=["Alerts & Issue Tracking"],
    summary="Get all invoice issues with 48h tracking",
)
async def get_alert_issues(
    include_resolved: bool = Query(False, description="Include resolved invoices in list"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve invoice issues with real-time 48-hour escalation tracking for authenticated user."""
    uid = get_user_id(current_user)
    if include_resolved:
        query = select(Invoice).where(Invoice.user_id == uid).order_by(Invoice.created_at.desc())
    else:
        query = (
            select(Invoice)
            .where(
                Invoice.user_id == uid,
                Invoice.status.in_([
                    InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
                    InvoiceStatus.REJECTED.value,
                    InvoiceStatus.PENDING.value,
                ]),
            )
            .order_by(Invoice.created_at.desc())
        )

    result = await db.execute(query)
    all_invoices = result.scalars().all()

    now_utc = datetime.now(timezone.utc)
    issue_items: List[AlertIssueItem] = []

    open_count = 0
    overdue_48h_count = 0
    resolved_count = 0
    total_at_risk = 0.0

    for inv in all_invoices:
        if inv.created_at:
            created_dt = inv.created_at
            if created_dt.tzinfo is None:
                created_dt = created_dt.replace(tzinfo=timezone.utc)
            hours_open = round((now_utc - created_dt).total_seconds() / 3600.0, 1)
        else:
            hours_open = 0.0

        is_resolved = (inv.status == InvoiceStatus.PAID.value)
        is_overdue_48h = (hours_open >= 48.0) and not is_resolved
        escalated_48h = bool(
            inv.resolution_notes
            and ("48h Escalation" in inv.resolution_notes or "48-hour follow-up" in inv.resolution_notes)
        )

        if is_resolved:
            resolved_count += 1
        else:
            open_count += 1
            total_at_risk += float(inv.amount or 0.0)
            if is_overdue_48h:
                overdue_48h_count += 1

        inv_num_clean = inv.invoice_number or f"INV-{inv.id:04d}"
        desc = inv.reasoning or inv.resolution_notes or f"Invoice {inv_num_clean} requires review ({inv.status})"

        issue_items.append(
            AlertIssueItem(
                id=inv.id,
                invoice_id=inv.id,
                invoice_number=inv_num_clean,
                user_id=inv.user_id,
                vendor_name=inv.vendor_name,
                amount=float(inv.amount),
                due_date=str(inv.due_date),
                status=inv.status,
                issue_description=desc,
                created_at=inv.created_at.isoformat() if inv.created_at else "",
                hours_open=hours_open,
                is_overdue_48h=is_overdue_48h,
                escalated_48h=escalated_48h,
                vendor_email=inv.vendor_email,
                matched_ledger_id=inv.matched_ledger_id,
            )
        )

    return AlertIssueListResponse(
        total_issues=len(issue_items),
        open_count=open_count,
        overdue_48h_count=overdue_48h_count,
        resolved_count=resolved_count,
        total_at_risk_amount=round(total_at_risk, 2),
        issues=issue_items,
    )


@router.post(
    "/api/alerts/send-report",
    response_model=SendAlertReportResponse,
    tags=["Alerts & Issue Tracking"],
    summary="Generate CSV of remaining issues and dispatch to user email",
)
async def send_alert_report(
    payload: SendAlertReportRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
    _feat_guard: User = Depends(require_feature("alert_system")),
):
    """Generates an executive CSV file with remaining issue count, vendor names,
    and invoice details, and emails it directly to the user's email address.
    """
    uid = get_user_id(current_user)
    recipient = payload.recipient_email.strip()
    if not recipient:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Recipient email address is required.",
        )

    query = select(Invoice).where(Invoice.user_id == uid)
    if not payload.include_resolved:
        query = query.where(Invoice.status != InvoiceStatus.PAID.value)
    query = query.order_by(Invoice.created_at.desc())

    result = await db.execute(query)
    invoices = result.scalars().all()

    now_utc = datetime.now(timezone.utc)
    csv_output = io.StringIO()
    writer = csv.writer(csv_output)
    writer.writerow([
        "Invoice Number",
        "Vendor Name",
        "Amount (USD)",
        "Due Date",
        "Status",
        "Hours Open",
        "Overdue 48h",
        "Vendor Email",
        "Reasoning / Discrepancy",
        "Created At",
    ])

    rows_data = []
    total_amount = 0.0
    overdue_48h_cnt = 0

    for inv in invoices:
        if inv.created_at:
            c_dt = inv.created_at
            if c_dt.tzinfo is None:
                c_dt = c_dt.replace(tzinfo=timezone.utc)
            hrs = round((now_utc - c_dt).total_seconds() / 3600.0, 1)
        else:
            hrs = 0.0
        is_48h = (hrs >= 48.0) and (inv.status != InvoiceStatus.PAID.value)
        if is_48h:
            overdue_48h_cnt += 1
        total_amount += float(inv.amount or 0.0)

        inv_num_clean = inv.invoice_number or f"INV-{inv.id:04d}"
        row = [
            inv_num_clean,
            inv.vendor_name,
            f"{float(inv.amount):.2f}",
            str(inv.due_date),
            inv.status,
            f"{hrs}h",
            "YES" if is_48h else "NO",
            inv.vendor_email or "",
            (inv.reasoning or inv.resolution_notes or "").replace("\n", " "),
            inv.created_at.strftime("%Y-%m-%d %H:%M:%S") if inv.created_at else "",
        ]
        writer.writerow(row)
        rows_data.append(row)

    csv_content = csv_output.getvalue()
    csv_filename = f"autocfo_unresolved_issues_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"

    table_rows_html = "".join(
        f"<tr style='border-bottom: 1px solid #e2e8f0;'>"
        f"<td style='padding: 8px 12px; font-weight: 600;'>{r[0]}</td>"
        f"<td style='padding: 8px 12px;'>{html.escape(str(r[1]))}</td>"
        f"<td style='padding: 8px 12px; font-weight: 600; color: #0f172a;'>${r[2]}</td>"
        f"<td style='padding: 8px 12px;'>{r[3]}</td>"
        f"<td style='padding: 8px 12px;'><span style='background: {'#fef2f2' if r[6]=='YES' else '#eff6ff'}; color: {'#b91c1c' if r[6]=='YES' else '#1d4ed8'}; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;'>{r[4]}</span></td>"
        f"<td style='padding: 8px 12px;'>{r[5]}</td>"
        f"</tr>"
        for r in rows_data[:15]
    )

    remaining_count = len(invoices)
    subject = f"AutoCFO Alert Report: {remaining_count} Remaining Unresolved Invoices (${total_amount:,.2f} at risk)"

    plain_body = f"""AutoCFO Executive Alert Report
--------------------------------------------------
Total Remaining Issues: {remaining_count}
Total At-Risk Exposure: ${total_amount:,.2f}
Overdue > 48 Hours:     {overdue_48h_cnt}

The full itemized dataset has been exported and attached to this email as:
{csv_filename} ({len(csv_content.encode('utf-8'))} bytes).

Summary of Vendors with Open Issues:
"""
    for r in rows_data[:10]:
        plain_body += f"- Invoice {r[0]}: {r[1]} - ${r[2]} (Due: {r[3]}, Open: {r[5]})\n"

    if len(rows_data) > 10:
        plain_body += f"... and {len(rows_data) - 10} more in the attached CSV.\n"

    plain_body += "\nPlease review in the AutoCFO Alert Center to approve, reconcile, or escalate."

    html_body = f"""<!DOCTYPE html>
<html>
<head><meta charset='utf-8'></head>
<body style='font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background-color: #f8fafc; padding: 24px; color: #1e293b;'>
  <div style='max-width: 680px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);'>
    <div style='background: linear-gradient(135deg, #0f172a 0%, #312e81 100%); padding: 24px 32px; color: #ffffff;'>
      <h2 style='margin: 0; font-size: 20px; font-weight: 700;'>AutoCFO Alert Center — Executive Issue Report</h2>
      <p style='margin: 6px 0 0 0; font-size: 13px; color: #cbd5e1;'>Remaining Unresolved Invoices &amp; 48-Hour Escalation Summary</p>
    </div>
    <div style='padding: 24px 32px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;'>
      <div style='display: flex; gap: 16px;'>
        <div style='background: white; padding: 12px 18px; border-radius: 8px; border: 1px solid #e2e8f0;'>
          <div style='font-size: 11px; color: #64748b; text-transform: uppercase;'>Open Issues</div>
          <div style='font-size: 20px; font-weight: 700; color: #0f172a;'>{remaining_count}</div>
        </div>
        <div style='background: white; padding: 12px 18px; border-radius: 8px; border: 1px solid #e2e8f0;'>
          <div style='font-size: 11px; color: #64748b; text-transform: uppercase;'>Amount at Risk</div>
          <div style='font-size: 20px; font-weight: 700; color: #b91c1c;'>${total_amount:,.2f}</div>
        </div>
        <div style='background: white; padding: 12px 18px; border-radius: 8px; border: 1px solid #e2e8f0;'>
          <div style='font-size: 11px; color: #64748b; text-transform: uppercase;'>Overdue &gt; 48h</div>
          <div style='font-size: 20px; font-weight: 700; color: #d97706;'>{overdue_48h_cnt}</div>
        </div>
      </div>
    </div>
    <div style='padding: 24px 32px;'>
      <h3 style='margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: #334155;'>Unresolved Invoices Preview (Top {min(15, len(rows_data))})</h3>
      <table style='width: 100%; border-collapse: collapse; font-size: 12px; text-align: left;'>
        <thead>
          <tr style='background: #f1f5f9; color: #475569;'>
            <th style='padding: 8px 12px;'>Invoice</th>
            <th style='padding: 8px 12px;'>Vendor</th>
            <th style='padding: 8px 12px;'>Amount</th>
            <th style='padding: 8px 12px;'>Due Date</th>
            <th style='padding: 8px 12px;'>Status</th>
            <th style='padding: 8px 12px;'>Open</th>
          </tr>
        </thead>
        <tbody>
          {table_rows_html}
        </tbody>
      </table>
      <div style='margin-top: 18px; padding: 12px 16px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; font-size: 12px; color: #1e40af;'>
        📎 <strong>Attached:</strong> <code>{csv_filename}</code> with full details for all {remaining_count} records.
      </div>
    </div>
    <div style='background: #f1f5f9; border-top: 1px solid #e2e8f0; padding: 16px 32px; text-align: center; font-size: 11px; color: #64748b;'>
      AutoCFO Autonomous Finance Engine &bull; Dispatched to {recipient}
    </div>
  </div>
</body>
</html>"""

    dispatch = send_email_with_csv_attachment(
        recipient_email=recipient,
        subject=subject,
        body=plain_body,
        csv_filename=csv_filename,
        csv_content=csv_content,
        html_body=html_body,
    )

    return SendAlertReportResponse(
        success=True,
        message=dispatch.get("message", f"Report successfully dispatched to {recipient}"),
        total_issues_reported=remaining_count,
        recipient_email=recipient,
        csv_filename=csv_filename,
        csv_content=csv_content,
    )


@router.post(
    "/api/alerts/escalate-48h/{invoice_id}",
    tags=["Alerts & Issue Tracking"],
    summary="Escalate an overdue 48-hour invoice issue with follow-up email",
)
async def escalate_48h_issue(
    invoice_id: int,
    user_email: Optional[str] = Query(None, description="Optional user email to CC or notify"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Sends a 48-hour return follow-up email to the vendor regarding unresolved invoice issue."""
    uid = get_user_id(current_user)
    query = select(Invoice).where(Invoice.id == invoice_id, Invoice.user_id == uid)
    res = await db.execute(query)
    invoice = res.scalar_one_or_none()
    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice #{invoice_id} not found.",
        )

    recipient = invoice.vendor_email or infer_vendor_email(invoice.vendor_name)
    timestamp_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")
    inv_num_clean = invoice.invoice_number or f"INV-{invoice.id:04d}"

    email_content = (
        f"URGENT: 48-Hour Return Escalation Notice – Invoice {inv_num_clean} [{invoice.vendor_name}]\n\n"
        f"Dear Accounts Payable Team at {invoice.vendor_name},\n\n"
        f"This is an automated 48-hour escalation regarding Invoice {inv_num_clean} for the amount of ${float(invoice.amount):,.2f}.\n"
        f"This invoice has remained unresolved in our human review queue for over 48 hours without matching settlement records.\n\n"
        f"Discrepancy / Status Note:\n"
        f"{invoice.reasoning or 'No corresponding bank transaction matched within acceptable variance.'}\n\n"
        f"Please provide updated remittance advice, correct banking references, or a revised statement within 24 hours.\n\n"
        f"Sincerely,\n"
        f"Autonomous Office of the CFO"
    )

    dispatch = send_real_gmail(
        recipient_email=recipient,
        raw_content=email_content,
        invoice_id=invoice.id,
        vendor_name=invoice.vendor_name,
    )

    note = f"48h Escalation email sent to {recipient} at {timestamp_str}"
    if invoice.resolution_notes:
        invoice.resolution_notes = f"{invoice.resolution_notes} | {note}"
    else:
        invoice.resolution_notes = note

    await db.commit()
    await db.refresh(invoice)

    return {
        "status": "escalated",
        "invoice_id": invoice.id,
        "invoice_number": inv_num_clean,
        "vendor_name": invoice.vendor_name,
        "recipient_email": recipient,
        "message": f"48-Hour escalation email sent to {recipient}.",
        "dispatched_at": timestamp_str,
    }


@router.post(
    "/api/alerts/resolve/{invoice_id}",
    tags=["Alerts & Issue Tracking"],
    summary="Mark an alert issue as resolved",
)
async def resolve_alert_issue(
    invoice_id: int,
    payload: ResolveExceptionRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Mark an invoice issue as resolved (paid or rejected)."""
    uid = get_user_id(current_user)
    query = select(Invoice).where(Invoice.id == invoice_id, Invoice.user_id == uid)
    res = await db.execute(query)
    invoice = res.scalar_one_or_none()
    if not invoice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invoice #{invoice_id} not found.",
        )

    target_status = payload.action
    if target_status not in (InvoiceStatus.PAID.value, InvoiceStatus.REJECTED.value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid action '{target_status}'. Must be 'paid' or 'rejected'.",
        )

    invoice.status = target_status
    invoice.ai_reconciliation_scheduled = False
    invoice.reconciliation_date = None
    invoice.payment_terms_days = None
    resolution_text = f"Resolved via Alert Center ({target_status.upper()})"
    if payload.notes:
        resolution_text += f": {payload.notes.strip()}"

    if invoice.resolution_notes:
        invoice.resolution_notes = f"{invoice.resolution_notes} | {resolution_text}"
    else:
        invoice.resolution_notes = resolution_text

    await db.commit()
    await db.refresh(invoice)

    return {
        "status": "resolved",
        "invoice_id": invoice.id,
        "invoice_number": invoice.invoice_number or f"INV-{invoice.id:04d}",
        "new_status": invoice.status,
        "resolution_notes": invoice.resolution_notes,
    }


# ---------------------------------------------------------
# Payment & Invoice Generation Reminders Endpoints
# ---------------------------------------------------------
@router.get(
    "/api/reminders/",
    response_model=List[ReminderResponse],
    tags=["Reminders"],
    summary="List all reminders with optional filtering",
)
async def list_reminders(
    user_email: Optional[str] = Query(None, description="Filter by user email"),
    category: Optional[str] = Query(None, description="Filter by category (payment_due, invoice_generation, audit, custom)"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status (active, completed, snoozed)"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Fetch user reminders for payment due, missing invoice generation, and audit tasks for authenticated user."""
    uid = get_user_id(current_user)
    u_email = (current_user.get("email") if current_user else None)

    query = select(Reminder).order_by(Reminder.remind_date.asc(), Reminder.created_at.desc())
    if u_email:
        query = query.where(or_(Reminder.user_id == uid, Reminder.user_email == u_email))
    else:
        query = query.where(Reminder.user_id == uid)

    if user_email:
        query = query.where(Reminder.user_email == user_email.strip())
    if category:
        query = query.where(Reminder.category == category.strip().lower())
    if status_filter:
        query = query.where(Reminder.status == status_filter.strip().lower())

    result = await db.execute(query)
    return result.scalars().all()


@router.post(
    "/api/reminders/",
    response_model=ReminderResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Reminders"],
    summary="Create a new payment or invoice generation reminder",
)
async def create_reminder(
    payload: ReminderCreate,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
    _feat_guard: User = Depends(require_feature("alert_system")),
):
    """Creates a new scheduled reminder in the database for the authenticated user."""
    uid = get_user_id(current_user)
    target_email = ((current_user.get("email") if current_user else None) or payload.user_email or "finance@company.com").strip()
    reminder = Reminder(
        user_id=uid,
        user_email=target_email,
        title=payload.title.strip(),
        category=payload.category or "payment_due",
        vendor_name=payload.vendor_name.strip() if payload.vendor_name else None,
        invoice_id=payload.invoice_id,
        amount=payload.amount,
        remind_date=payload.remind_date,
        frequency=payload.frequency or "once",
        status="active",
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(reminder)
    await db.commit()
    await db.refresh(reminder)
    return reminder


@router.put(
    "/api/reminders/{reminder_id}",
    response_model=ReminderResponse,
    tags=["Reminders"],
    summary="Update reminder status or details",
)
async def update_reminder(
    reminder_id: int,
    payload: ReminderUpdate,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Update reminder status (completed, snoozed), remind_date, or notes."""
    uid = get_user_id(current_user)
    query = select(Reminder).where(Reminder.id == reminder_id)
    result = await db.execute(query)
    reminder = result.scalar_one_or_none()
    if not reminder or (reminder.user_id and reminder.user_id != uid):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Reminder #{reminder_id} not found.",
        )

    if payload.title is not None:
        reminder.title = payload.title.strip()
    if payload.category is not None:
        reminder.category = payload.category.strip()
    if payload.status is not None:
        reminder.status = payload.status.strip().lower()
    if payload.remind_date is not None:
        reminder.remind_date = payload.remind_date.strip()
    if payload.frequency is not None:
        reminder.frequency = payload.frequency.strip()
    if payload.notes is not None:
        reminder.notes = payload.notes.strip()

    await db.commit()
    await db.refresh(reminder)
    return reminder


@router.delete(
    "/api/reminders/{reminder_id}",
    tags=["Reminders"],
    summary="Delete a reminder",
)
async def delete_reminder(
    reminder_id: int,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Permanently delete a reminder."""
    uid = get_user_id(current_user)
    query = select(Reminder).where(Reminder.id == reminder_id)
    result = await db.execute(query)
    reminder = result.scalar_one_or_none()
    if not reminder or (reminder.user_id and reminder.user_id != uid):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Reminder #{reminder_id} not found.",
        )

    await db.delete(reminder)
    await db.commit()
    return {"status": "deleted", "id": reminder_id}


@router.post(
    "/api/reminders/{reminder_id}/send-now",
    tags=["Reminders"],
    summary="Send reminder email immediately to user email",
)
async def send_reminder_now(
    reminder_id: int,
    user_email: Optional[str] = Query(None, description="Override recipient email"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Dispatches a structured email notification for this reminder immediately to the user's email."""
    uid = get_user_id(current_user)
    query = select(Reminder).where(Reminder.id == reminder_id)
    result = await db.execute(query)
    reminder = result.scalar_one_or_none()
    if not reminder or (reminder.user_id and reminder.user_id != uid):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Reminder #{reminder_id} not found.",
        )

    recipient = (user_email or reminder.user_email).strip()
    timestamp_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")

    category_labels = {
        "payment_due": "Payment Due Reminder",
        "invoice_generation": "Invoice Generation Request",
        "audit": "Reconciliation Audit Task",
        "custom": "Finance Reminder",
    }
    cat_label = category_labels.get(reminder.category, reminder.category.replace("_", " ").title())

    subject = f"AutoCFO Reminder: {reminder.title} [{cat_label}]"
    amount_str = f"Amount:    ${reminder.amount:,.2f}\n" if reminder.amount else ""
    body = (
        f"AutoCFO Finance Reminder Notification\n"
        f"--------------------------------------------------\n"
        f"Task:      {reminder.title}\n"
        f"Type:      {cat_label}\n"
        f"Target:    {reminder.vendor_name or 'General AP'}\n"
        f"Due Date:  {reminder.remind_date}\n"
        f"{amount_str}"
        f"Frequency: {reminder.frequency.title()}\n"
        f"Notes:     {reminder.notes or 'None'}\n\n"
        f"Dispatched autonomously via AutoCFO at {timestamp_str}.\n"
    )

    dispatch = send_real_gmail(
        recipient_email=recipient,
        raw_content=body,
        invoice_id=reminder.invoice_id,
        vendor_name=reminder.vendor_name or "AutoCFO Reminder",
    )

    reminder.last_sent_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(reminder)

    return {
        "status": "sent",
        "reminder_id": reminder.id,
        "recipient_email": recipient,
        "subject": subject,
        "message": f"Reminder email successfully dispatched to {recipient}.",
        "dispatched_at": timestamp_str,
    }

