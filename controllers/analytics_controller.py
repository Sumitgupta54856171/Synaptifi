"""controllers/analytics_controller.py - Dashboard statistics, reconciliation audit history & CSV export."""

import csv
import io
import logging
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import and_, func, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user, get_user_id, verify_clerk_token
from database import get_db
from email_service import get_gmail_credentials
from models import BankLedger, Company, Invoice, InvoiceStatus, User
from rbac_service import get_active_company
from schemas import DashboardStats, EmailConfigStatus, InvoiceResponse

logger = logging.getLogger('autocfo.controllers.analytics')

router = APIRouter(tags=['Dashboard & Analytics'])

@router.get(
    "/api/email/status",
    response_model=EmailConfigStatus,
    tags=["Email"],
    summary="Check Gmail SMTP configuration status",
)
async def get_email_status():
    """Returns whether real Gmail SMTP delivery is configured and the sender email address."""
    user, _ = get_gmail_credentials()
    return EmailConfigStatus(
        is_configured=bool(user),
        sender_email=user,
    )


# ---------------------------------------------------------
# CFO Dashboard Statistics Endpoint
# ---------------------------------------------------------
@router.get(
    "/api/stats",
    response_model=DashboardStats,
    tags=["Dashboard & Analytics"],
    summary="Get high-level CFO dashboard metrics",
)
async def get_dashboard_stats(
    request: Request,
    company_id: Optional[int] = Query(None, description="Optional company ID filter"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Return aggregated metrics for the Autonomous Office of the CFO dashboard for the authenticated user."""
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False
    header_cid = request.headers.get("X-Company-ID")
    target_cid = company_id or (int(header_cid) if header_cid and str(header_cid).isdigit() else None)

    if target_cid:
        scope_condition = or_(
            Invoice.company_id == target_cid,
            and_(Invoice.company_id.is_(None), or_(Invoice.user_id == uid, Invoice.user_id.is_(None))),
        )
        ledger_scope = or_(
            BankLedger.company_id == target_cid,
            and_(BankLedger.company_id.is_(None), or_(BankLedger.user_id == uid, BankLedger.user_id.is_(None))),
        )
    elif uid and uid not in (0, 1):
        scope_condition = Invoice.user_id == uid
        ledger_scope = BankLedger.user_id == uid
    elif is_demo or uid == 1 or uid is None:
        has_uid_invoices = await db.scalar(select(func.count(Invoice.id)).where(Invoice.user_id == uid)) if uid else 0
        if has_uid_invoices and has_uid_invoices > 0:
            scope_condition = Invoice.user_id == uid
            ledger_scope = BankLedger.user_id == uid
        else:
            scope_condition = true()
            ledger_scope = true()
    else:
        scope_condition = or_(Invoice.user_id == uid, Invoice.user_id.is_(None))
        ledger_scope = or_(BankLedger.user_id == uid, BankLedger.user_id.is_(None))

    # Invoice count and amount totals
    inv_counts = await db.execute(
        select(Invoice.status, func.count(Invoice.id), func.coalesce(func.sum(Invoice.amount), 0.0))
        .where(scope_condition)
        .group_by(Invoice.status)
    )
    status_map = {row[0]: (row[1], float(row[2])) for row in inv_counts.all()}

    pending_count, _ = status_map.get(InvoiceStatus.PENDING.value, (0, 0.0))
    paid_count, _ = status_map.get(InvoiceStatus.PAID.value, (0, 0.0))
    exception_count, _ = status_map.get(InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value, (0, 0.0))
    rejected_count, _ = status_map.get(InvoiceStatus.REJECTED.value, (0, 0.0))
    partial_payment_count, _ = status_map.get(InvoiceStatus.PARTIAL_PAYMENT.value, (0, 0.0))

    total_invoices = pending_count + paid_count + exception_count + rejected_count + partial_payment_count
    total_invoice_amt = sum(amount for _, amount in status_map.values())

    # Bank ledger total received for this user
    ledger_sum_res = await db.execute(
        select(func.coalesce(func.sum(BankLedger.received_amount), 0.0))
        .where(ledger_scope)
    )
    total_ledger_amt = float(ledger_sum_res.scalar_one())

    reconciliation_rate = (paid_count / total_invoices * 100.0) if total_invoices > 0 else 0.0

    return DashboardStats(
        total_invoices=total_invoices,
        pending_count=pending_count,
        paid_count=paid_count,
        exception_count=exception_count,
        rejected_count=rejected_count,
        total_invoice_amount=round(total_invoice_amt, 2),
        total_ledger_amount=round(total_ledger_amt, 2),
        reconciliation_rate_percent=round(reconciliation_rate, 2),
    )


# ---------------------------------------------------------
# Reconciliation Audit History Endpoints
# ---------------------------------------------------------
@router.get(
    "/api/history",
    response_model=List[InvoiceResponse],
    tags=["History"],
    summary="Get finalized invoice reconciliation audit history",
)
async def get_reconciliation_history(
    request: Request,
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status: paid, rejected, or all resolved"),
    company_id: Optional[int] = Query(None, description="Optional company ID filter"),
    start_date: Optional[date] = Query(None, description="Filter due_date >= start_date"),
    end_date: Optional[date] = Query(None, description="Filter due_date <= end_date"),
    skip: int = Query(0, ge=0),
    limit: int = Query(5000, ge=1, le=10000),
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Retrieve finalized reconciliation records (paid and rejected invoices) for audit trail."""
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False
    header_cid = request.headers.get("X-Company-ID")
    target_cid = company_id or (int(header_cid) if header_cid and str(header_cid).isdigit() else None)

    if target_cid:
        scope_condition = or_(
            Invoice.company_id == target_cid,
            and_(Invoice.company_id.is_(None), or_(Invoice.user_id == uid, Invoice.user_id.is_(None))),
        )
    elif uid and uid not in (0, 1):
        scope_condition = Invoice.user_id == uid
    elif is_demo or uid == 1 or uid is None:
        has_uid_invoices = await db.scalar(select(func.count(Invoice.id)).where(Invoice.user_id == uid)) if uid else 0
        if has_uid_invoices and has_uid_invoices > 0:
            scope_condition = Invoice.user_id == uid
        else:
            scope_condition = true()
    else:
        scope_condition = or_(Invoice.user_id == uid, Invoice.user_id.is_(None))

    conditions = [scope_condition]

    if status_filter and status_filter.strip().lower() in ("paid", "rejected"):
        conditions.append(Invoice.status == status_filter.strip().lower())
    else:
        conditions.append(Invoice.status.in_([InvoiceStatus.PAID.value, InvoiceStatus.REJECTED.value]))

    if start_date:
        conditions.append(Invoice.due_date >= start_date)
    if end_date:
        conditions.append(Invoice.due_date <= end_date)

    query = select(Invoice).where(*conditions).order_by(Invoice.id.desc()).offset(skip).limit(limit)
    res = await db.execute(query)
    return res.scalars().all()


@router.get(
    "/api/history/export-csv",
    tags=["History"],
    summary="Export invoice reconciliation history to CSV filtered by date",
)
async def export_history_csv(
    request: Request,
    start_date: Optional[date] = Query(None, description="Filter invoices with due date on or after this date (YYYY-MM-DD)"),
    end_date: Optional[date] = Query(None, description="Filter invoices with due date on or before this date (YYYY-MM-DD)"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status: paid, rejected, or all resolved"),
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Export finalized reconciliation history records to CSV format with optional date filtering for the authenticated user."""
    uid = get_user_id(current_user)
    header_cid = request.headers.get("X-Company-ID")
    target_cid = (int(header_cid) if header_cid and str(header_cid).isdigit() else None)

    if target_cid:
        scope_condition = or_(
            Invoice.company_id == target_cid,
            and_(Invoice.company_id.is_(None), or_(Invoice.user_id == uid, Invoice.user_id.is_(None))),
        )
    else:
        scope_condition = or_(Invoice.user_id == uid, Invoice.user_id.is_(None))

    conditions = [scope_condition]

    if status_filter and status_filter.strip().lower() in ("paid", "rejected"):
        conditions.append(Invoice.status == status_filter.strip().lower())
    else:
        conditions.append(Invoice.status.in_([InvoiceStatus.PAID.value, InvoiceStatus.REJECTED.value]))

    if start_date:
        conditions.append(Invoice.due_date >= start_date)
    if end_date:
        conditions.append(Invoice.due_date <= end_date)

    query = select(Invoice).where(*conditions).order_by(Invoice.due_date.desc(), Invoice.id.desc())
    result = await db.execute(query)
    invoices = result.scalars().all()

    # Generate CSV in memory with UTF-8 BOM for Excel compatibility
    csv_buffer = io.StringIO()
    csv_buffer.write("\ufeff")
    writer = csv.writer(csv_buffer)

    writer.writerow([
        "Invoice Number",
        "Vendor Name",
        "Amount ($)",
        "Due Date",
        "Outcome",
        "Matched Bank Ledger Reference",
        "Decision Source",
        "AI Reasoning & Audit Notes",
        "Created Date",
    ])

    for inv in invoices:
        notes = inv.resolution_notes or inv.reasoning or ""
        lower_notes = notes.lower()
        if "human review" in lower_notes or "cfo" in lower_notes:
            decision_src = "Human Reviewer"
        elif "rejected" in inv.status.lower():
            decision_src = "Human Reviewer (Rejected)"
        else:
            decision_src = "AI Agent (Auto-Reconciled)"

        inv_code = inv.invoice_number or f"INV-{inv.id:04d}"
        ledger_code = f"TXN-{inv.matched_ledger_id:04d}" if inv.matched_ledger_id else "N/A"

        writer.writerow([
            inv_code,
            inv.vendor_name,
            f"{inv.amount:.2f}",
            inv.due_date.isoformat() if inv.due_date else "",
            inv.status.upper(),
            ledger_code,
            decision_src,
            notes,
            inv.created_at.strftime("%Y-%m-%d %H:%M:%S") if inv.created_at else "",
        ])

    csv_data = csv_buffer.getvalue()
    csv_buffer.close()

    date_part = ""
    if start_date and end_date:
        date_part = f"_{start_date}_to_{end_date}"
    elif start_date:
        date_part = f"_from_{start_date}"
    elif end_date:
        date_part = f"_up_to_{end_date}"
    else:
        date_part = f"_{date.today().isoformat()}"

    filename = f"reconciliation_history{date_part}.csv"

    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-cache",
        },
    )


# =========================================================
