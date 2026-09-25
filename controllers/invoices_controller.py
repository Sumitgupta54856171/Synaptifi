"""controllers/invoices_controller.py - Invoice management, tax system, reminders & document upload endpoints."""

import asyncio
import logging
import os
import shutil
import time
import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from celery.result import AsyncResult
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import JSONResponse
from sqlalchemy import and_, func, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user, get_user_id, verify_clerk_token
from bank_extractor import extract_and_persist_bank_statement
from billing_service import check_usage_limit, increment_user_invoice_usage
from celery_app import celery_app, extract_invoice_task
from database import get_db
from file_extractor import extract_and_persist_invoice
from hybrid_extractor import BulkInvoiceResponse, persist_bulk_invoices_to_db, run_hybrid_pdf_pipeline
from models import Company, Invoice, InvoiceStatus, InvoiceTax, UsageTracker, User
from payment_terms_service import calculate_payment_terms_dates, process_payment_terms_reminders
from rbac_service import check_user_permission, get_active_company, log_audit_event, require_permission
from schemas import (
    ApplyTaxRequest,
    InvoiceBatchImportPayload,
    InvoiceBatchItem,
    InvoiceCreate,
    InvoiceResponse,
    InvoiceTaxItem,
    InvoiceTaxResponse,
    TaskResponse,
    TaxSystemStats,
    UploadInvoiceResponse,
)
from services.rate_limiter import UPLOAD_RATE_LIMIT, limiter
from services.task_service import (
    ALLOWED_EXTENSIONS,
    IN_MEMORY_TASKS,
    TEMP_DIR,
    _run_local_extract,
)

logger = logging.getLogger('autocfo.controllers.invoices')

router = APIRouter(tags=['Invoice Management & Tax'])

# Invoice Management Endpoints
# ---------------------------------------------------------
@router.post(
    "/api/invoices/",
    response_model=InvoiceResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Invoices"],
    summary="Create a new invoice",
)
async def create_invoice(
    invoice_in: InvoiceCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
    _usage_guard: Tuple[User, UsageTracker] = Depends(check_usage_limit),
):
    """Create a new vendor invoice with 'pending' status scoped to the current user and active company."""
    uid = get_user_id(current_user)
    try:
        header_cid = request.headers.get("X-Company-ID")
        resolved_cid = int(header_cid) if header_cid and str(header_cid).isdigit() else None

        clean_inv_num = invoice_in.invoice_number.strip() if invoice_in.invoice_number else None
        is_scheduled = bool(invoice_in.ai_reconciliation_scheduled)
        if is_scheduled:
            inv_d, terms_d, due_d, recon_d = calculate_payment_terms_dates(
                invoice_date=invoice_in.invoice_date,
                payment_terms_days=invoice_in.payment_terms_days or 30,
                due_date=invoice_in.due_date,
            )
        else:
            inv_d = invoice_in.invoice_date
            terms_d = None
            due_d = invoice_in.due_date or inv_d or date.today()
            recon_d = None

        has_tax = bool(invoice_in.tax_applied or invoice_in.tax_details or (invoice_in.subtotal is not None and invoice_in.subtotal > 0))
        new_invoice = Invoice(
            user_id=uid,
            company_id=resolved_cid,
            invoice_number=clean_inv_num,
            vendor_name=invoice_in.vendor_name.strip(),
            amount=round(invoice_in.amount, 2),
            invoice_date=inv_d,
            ai_reconciliation_scheduled=is_scheduled,
            payment_terms_days=terms_d,
            due_date=due_d,
            reconciliation_date=recon_d,
            vendor_email=invoice_in.vendor_email,
            status=invoice_in.status.value if invoice_in.status else InvoiceStatus.PENDING.value,
            resolution_notes=invoice_in.resolution_notes,
            tax_applied=has_tax,
        )
        db.add(new_invoice)
        await db.commit()
        await db.refresh(new_invoice)

        if has_tax:
            t_sub = invoice_in.subtotal
            t_tax = invoice_in.tax_amount
            t_rate = invoice_in.tax_rate if invoice_in.tax_rate is not None else 18.0
            t_type = invoice_in.tax_type or "GST"
            if invoice_in.tax_details:
                t_sub = invoice_in.tax_details.subtotal
                t_tax = invoice_in.tax_details.tax_amount
                t_rate = invoice_in.tax_details.tax_rate
                t_type = invoice_in.tax_details.tax_type

            if t_sub is None:
                t_sub = round(invoice_in.amount / (1 + (t_rate / 100)), 2)
            if t_tax is None:
                t_tax = round(invoice_in.amount - t_sub, 2)
            t_total = round(t_sub + t_tax, 2)

            tax_rec = InvoiceTax(
                invoice_id=new_invoice.id,
                subtotal=t_sub,
                tax_amount=t_tax,
                total=t_total,
                tax_type=t_type,
                tax_rate=t_rate,
            )
            db.add(tax_rec)
            await db.commit()
            await db.refresh(new_invoice)

        if not new_invoice.invoice_number:
            new_invoice.invoice_number = f"INV-{new_invoice.id:04d}"
            await db.commit()
            await db.refresh(new_invoice)

        # Increment user monthly/trial invoice counter
        await increment_user_invoice_usage(uid, db, count=1)

        logger.info("Created Invoice #%d (inv_num='%s') for '%s' ($%.2f) tax_applied=%s user=%d company=%s", new_invoice.id, new_invoice.invoice_number, new_invoice.vendor_name, new_invoice.amount, new_invoice.tax_applied, uid, resolved_cid)
        return new_invoice
    except HTTPException:
        await db.rollback()
        raise
    except Exception as e:
        await db.rollback()
        logger.error("Failed to create invoice: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create invoice: {str(e)}",
        )


@router.get(
    "/api/invoices/",
    response_model=List[InvoiceResponse],
    tags=["Invoices"],
    summary="List all invoices",
)
async def list_invoices(
    request: Request,
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status: pending, paid, exception_human_review, rejected"),
    company_id: Optional[int] = Query(None, description="Optional company ID filter"),
    skip: int = Query(0, ge=0),
    limit: int = Query(5000, ge=1, le=10000),
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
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
    if status_filter:
        conditions.append(Invoice.status == status_filter.strip().lower())

    query = select(Invoice).where(*conditions).order_by(Invoice.id.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get(
    "/api/invoices/{invoice_id}",
    response_model=InvoiceResponse,
    tags=["Invoices"],
    summary="Get invoice by ID",
)
async def get_invoice(
    invoice_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Retrieve a single invoice by its ID with resilient primary key and fallback resolution."""
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False

    # Primary lookup by primary key ID
    invoice = await db.get(Invoice, invoice_id)
    if not invoice:
        # Fallback lookup by invoice number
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
            detail=f"Invoice #{invoice_id} not found",
        )

    # Scoping check
    if uid is not None and not is_demo and uid != 1 and invoice.user_id is not None and invoice.user_id != uid:
        user_role = (current_user or {}).get("role", "")
        if user_role not in ("cfo_admin", "admin", "owner"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied to Invoice #{invoice_id}.",
            )

    header_cid = request.headers.get("X-Company-ID")
    if header_cid and str(header_cid).isdigit() and invoice.company_id:
        if invoice.company_id != int(header_cid):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-company access denied for this invoice.",
            )

    return invoice


# ---------------------------------------------------------
# Tax System Management & Invoices Register Endpoints
# ---------------------------------------------------------
async def prepare_tax_invoices_for_reconciliation(db: AsyncSession, user_id: Optional[int] = None) -> int:
    """Pre-reconciliation tax adjustment: Replaces total amount with subtotal amount for all tax-applied invoices."""
    query = select(Invoice).where(
        Invoice.tax_applied == True,
        Invoice.status == InvoiceStatus.PENDING.value,
    )
    if user_id is not None and user_id not in (0, 1):
        query = query.where(Invoice.user_id == user_id)

    res = await db.execute(query)
    invoices = res.scalars().all()
    updated = 0
    for inv in invoices:
        tax_res = await db.execute(select(InvoiceTax).where(InvoiceTax.invoice_id == inv.id))
        tax_rec = tax_res.scalar_one_or_none()
        if tax_rec and tax_rec.subtotal and tax_rec.subtotal > 0:
            if abs(inv.amount - tax_rec.subtotal) > 0.001:
                logger.info(
                    "Tax Adjustment before AI Reconciliation for Invoice #%d (%s): replacing total $%.2f with subtotal $%.2f",
                    inv.id, inv.invoice_number, inv.amount, tax_rec.subtotal,
                )
                inv.amount = round(float(tax_rec.subtotal), 2)
                updated += 1
    if updated > 0:
        await db.commit()
    return updated


@router.get(
    "/api/tax-system/invoices",
    response_model=List[InvoiceTaxItem],
    tags=["Tax System"],
    summary="List all invoices with tax breakdown details",
)
async def list_tax_invoices(
    request: Request,
    tax_applied_only: bool = Query(False, description="Filter only invoices with tax applied"),
    tax_type_filter: Optional[str] = Query(None, description="Filter by tax type: GST, VAT, Sales Tax"),
    skip: int = Query(0, ge=0),
    limit: int = Query(5000, ge=1, le=10000),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Retrieve all invoices with itemized tax details (subtotal, tax_amount, total, tax_type, tax_rate)."""
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False

    if uid and uid not in (0, 1):
        scope_condition = Invoice.user_id == uid
    elif is_demo or uid == 1 or uid is None:
        has_uid = await db.scalar(select(func.count(Invoice.id)).where(Invoice.user_id == uid)) if uid else 0
        if has_uid and has_uid > 0:
            scope_condition = Invoice.user_id == uid
        else:
            scope_condition = true()
    else:
        scope_condition = or_(Invoice.user_id == uid, Invoice.user_id.is_(None))

    conditions = [scope_condition]
    if tax_applied_only:
        conditions.append(Invoice.tax_applied == True)

    query = select(Invoice).where(*conditions).order_by(Invoice.due_date.desc(), Invoice.id.desc()).offset(skip).limit(limit)
    res = await db.execute(query)
    invoices = res.scalars().all()

    items: List[InvoiceTaxItem] = []
    for inv in invoices:
        tax_res = await db.execute(select(InvoiceTax).where(InvoiceTax.invoice_id == inv.id))
        tax_rec = tax_res.scalar_one_or_none()

        has_tax = bool(inv.tax_applied and tax_rec)
        subtotal = round(float(tax_rec.subtotal), 2) if (has_tax and tax_rec) else round(float(inv.amount), 2)
        tax_amount = round(float(tax_rec.tax_amount), 2) if (has_tax and tax_rec) else 0.0
        total = round(float(tax_rec.total), 2) if (has_tax and tax_rec) else round(float(inv.amount), 2)
        tax_type = tax_rec.tax_type if (has_tax and tax_rec) else "GST"
        tax_rate = round(float(tax_rec.tax_rate), 1) if (has_tax and tax_rec) else 0.0

        if tax_type_filter and has_tax and tax_type.lower() != tax_type_filter.strip().lower():
            continue

        inv_type = (
            f"Payment Terms (Net {inv.payment_terms_days or 30}d)"
            if inv.ai_reconciliation_scheduled
            else "General Invoice"
        )
        recon_amt = subtotal if inv.tax_applied else total

        items.append(
            InvoiceTaxItem(
                id=tax_rec.id if tax_rec else inv.id,
                invoice_id=inv.id,
                invoice_number=inv.invoice_number or f"INV-{inv.id:04d}",
                vendor_name=inv.vendor_name,
                invoice_type=inv_type,
                due_date=str(inv.due_date),
                status=inv.status,
                tax_applied=bool(inv.tax_applied),
                subtotal=subtotal,
                tax_amount=tax_amount,
                total=total,
                tax_type=tax_type,
                tax_rate=tax_rate,
                reconciliation_amount=recon_amt,
                ai_reconciliation_scheduled=inv.ai_reconciliation_scheduled,
                payment_terms_days=inv.payment_terms_days,
                created_at=str(inv.created_at) if inv.created_at else None,
            )
        )
    return items


@router.get(
    "/api/tax-system/stats",
    response_model=TaxSystemStats,
    tags=["Tax System"],
    summary="Get aggregated tax statistics across invoices",
)
async def get_tax_stats(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Return summary tax analytics: total tax collected, subtotal volume, breakdown by tax type, and tax-applied counts."""
    uid = get_user_id(current_user)
    is_demo = current_user.get("is_demo_session", False) if current_user else False

    if uid and uid not in (0, 1):
        scope_condition = Invoice.user_id == uid
    elif is_demo or uid == 1 or uid is None:
        has_uid = await db.scalar(select(func.count(Invoice.id)).where(Invoice.user_id == uid)) if uid else 0
        if has_uid and has_uid > 0:
            scope_condition = Invoice.user_id == uid
        else:
            scope_condition = true()
    else:
        scope_condition = or_(Invoice.user_id == uid, Invoice.user_id.is_(None))

    inv_res = await db.execute(select(Invoice).where(scope_condition))
    invoices = inv_res.scalars().all()

    total_invoices_count = len(invoices)
    tax_applied_count = 0
    general_tax_count = 0
    payment_terms_tax_count = 0
    total_tax_amount = 0.0
    total_subtotal_amount = 0.0
    total_gross_amount = 0.0
    tax_rates: List[float] = []
    type_breakdown: Dict[str, int] = {"GST": 0, "VAT": 0, "Sales Tax": 0}

    for inv in invoices:
        if inv.tax_applied:
            tax_res = await db.execute(select(InvoiceTax).where(InvoiceTax.invoice_id == inv.id))
            tax_rec = tax_res.scalar_one_or_none()
            if tax_rec:
                tax_applied_count += 1
                total_tax_amount += tax_rec.tax_amount
                total_subtotal_amount += tax_rec.subtotal
                total_gross_amount += tax_rec.total
                if tax_rec.tax_rate > 0:
                    tax_rates.append(tax_rec.tax_rate)
                ttype = tax_rec.tax_type or "GST"
                type_breakdown[ttype] = type_breakdown.get(ttype, 0) + 1

                if inv.ai_reconciliation_scheduled:
                    payment_terms_tax_count += 1
                else:
                    general_tax_count += 1
            else:
                total_gross_amount += inv.amount
                total_subtotal_amount += inv.amount
        else:
            total_gross_amount += inv.amount
            total_subtotal_amount += inv.amount

    avg_rate = round(sum(tax_rates) / len(tax_rates), 1) if tax_rates else 0.0

    return TaxSystemStats(
        total_tax_amount=round(total_tax_amount, 2),
        total_subtotal_amount=round(total_subtotal_amount, 2),
        total_gross_amount=round(total_gross_amount, 2),
        total_invoices_count=total_invoices_count,
        tax_applied_count=tax_applied_count,
        general_tax_count=general_tax_count,
        payment_terms_tax_count=payment_terms_tax_count,
        average_tax_rate=avg_rate,
        tax_type_breakdown=type_breakdown,
    )


@router.post(
    "/api/tax-system/invoices/{invoice_id}/apply-tax",
    response_model=InvoiceTaxItem,
    tags=["Tax System"],
    summary="Apply or edit tax breakdown details for an invoice",
)
async def apply_invoice_tax(
    invoice_id: int,
    payload: ApplyTaxRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Apply tax breakdown (subtotal, tax_amount, total, tax_type, tax_rate) to an invoice.
    Marks tax_applied = True and adjusts invoice.amount to subtotal if currently pending.
    """
    invoice = await db.get(Invoice, invoice_id)
    if not invoice:
        res = await db.execute(select(Invoice).where(or_(Invoice.id == invoice_id, Invoice.invoice_number == f"INV-{invoice_id}")))
        invoice = res.scalar_one_or_none()

    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Invoice #{invoice_id} not found.")

    subtotal = round(float(payload.subtotal), 2)
    tax_rate = round(float(payload.tax_rate), 1)
    tax_type = (payload.tax_type or "GST").strip()

    if payload.tax_amount is not None and payload.tax_amount >= 0:
        tax_amount = round(float(payload.tax_amount), 2)
    else:
        tax_amount = round(subtotal * (tax_rate / 100.0), 2)

    if payload.total is not None and payload.total >= 0:
        total = round(float(payload.total), 2)
    else:
        total = round(subtotal + tax_amount, 2)

    tax_res = await db.execute(select(InvoiceTax).where(InvoiceTax.invoice_id == invoice.id))
    tax_rec = tax_res.scalar_one_or_none()

    if tax_rec:
        tax_rec.subtotal = subtotal
        tax_rec.tax_amount = tax_amount
        tax_rec.total = total
        tax_rec.tax_type = tax_type
        tax_rec.tax_rate = tax_rate
    else:
        tax_rec = InvoiceTax(
            invoice_id=invoice.id,
            subtotal=subtotal,
            tax_amount=tax_amount,
            total=total,
            tax_type=tax_type,
            tax_rate=tax_rate,
        )
        db.add(tax_rec)

    invoice.tax_applied = True
    if invoice.status == InvoiceStatus.PENDING.value:
        invoice.amount = subtotal

    await db.commit()
    await db.refresh(invoice)
    await db.refresh(tax_rec)

    inv_type = (
        f"Payment Terms (Net {invoice.payment_terms_days or 30}d)"
        if invoice.ai_reconciliation_scheduled
        else "General Invoice"
    )

    return InvoiceTaxItem(
        id=tax_rec.id,
        invoice_id=invoice.id,
        invoice_number=invoice.invoice_number or f"INV-{invoice.id:04d}",
        vendor_name=invoice.vendor_name,
        invoice_type=inv_type,
        due_date=str(invoice.due_date),
        status=invoice.status,
        tax_applied=True,
        subtotal=subtotal,
        tax_amount=tax_amount,
        total=total,
        tax_type=tax_type,
        tax_rate=tax_rate,
        reconciliation_amount=subtotal,
        ai_reconciliation_scheduled=invoice.ai_reconciliation_scheduled,
        payment_terms_days=invoice.payment_terms_days,
        created_at=str(invoice.created_at) if invoice.created_at else None,
    )


@router.post(
    "/api/tax-system/invoices/{invoice_id}/remove-tax",
    response_model=InvoiceTaxItem,
    tags=["Tax System"],
    summary="Remove tax details from an invoice and revert to normal total",
)
async def remove_invoice_tax(
    invoice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Remove tax breakdown from an invoice and set tax_applied = False."""
    invoice = await db.get(Invoice, invoice_id)
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Invoice #{invoice_id} not found.")

    tax_res = await db.execute(select(InvoiceTax).where(InvoiceTax.invoice_id == invoice.id))
    tax_rec = tax_res.scalar_one_or_none()

    if tax_rec:
        if invoice.status == InvoiceStatus.PENDING.value:
            invoice.amount = round(float(tax_rec.total), 2)
        await db.delete(tax_rec)

    invoice.tax_applied = False
    await db.commit()
    await db.refresh(invoice)

    inv_type = (
        f"Payment Terms (Net {invoice.payment_terms_days or 30}d)"
        if invoice.ai_reconciliation_scheduled
        else "General Invoice"
    )

    return InvoiceTaxItem(
        id=invoice.id,
        invoice_id=invoice.id,
        invoice_number=invoice.invoice_number or f"INV-{invoice.id:04d}",
        vendor_name=invoice.vendor_name,
        invoice_type=inv_type,
        due_date=str(invoice.due_date),
        status=invoice.status,
        tax_applied=False,
        subtotal=round(float(invoice.amount), 2),
        tax_amount=0.0,
        total=round(float(invoice.amount), 2),
        tax_type="GST",
        tax_rate=0.0,
        reconciliation_amount=round(float(invoice.amount), 2),
        ai_reconciliation_scheduled=invoice.ai_reconciliation_scheduled,
        payment_terms_days=invoice.payment_terms_days,
        created_at=str(invoice.created_at) if invoice.created_at else None,
    )


@router.post(
    "/api/invoices/process-payment-terms-reminders",
    tags=["Invoices"],
    summary="Process automated payment terms reminders for overdue invoices past reconciliation date",
)
async def process_payment_terms_reminders_endpoint(
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Scan all invoices past their reconciliation date (due_date + 1 day).
    Identifies remaining unpaid balances and dispatches automated reminder emails
    to the user and overdue notices to the vendor.
    """
    uid = get_user_id(current_user)
    try:
        result = await process_payment_terms_reminders(session=db, user_id=uid)
        return result
    except Exception as e:
        logger.error("Failed to process payment terms reminders: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process payment terms reminders: {str(e)}",
        )


@router.post(
    "/api/invoices/{invoice_id}/send-overdue-reminders",
    tags=["Invoices"],
    summary="Immediately dispatch automated user reminder and vendor overdue notice for an invoice",
)
async def send_invoice_overdue_reminders_endpoint(
    invoice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Force dispatches automated user reminder and vendor overdue notice for a specific invoice."""
    uid = get_user_id(current_user)
    try:
        inv = await db.get(Invoice, invoice_id)
        if not inv:
            raise HTTPException(status_code=404, detail=f"Invoice #{invoice_id} not found.")
        if inv.status == InvoiceStatus.PAID.value:
            raise HTTPException(status_code=400, detail="Cannot send overdue reminders for an invoice that is already paid.")
        result = await process_payment_terms_reminders(session=db, user_id=uid, invoice_id=invoice_id, force=True)
        return result
    except Exception as e:
        logger.error("Failed to send overdue reminders for invoice #%d: %s", invoice_id, e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to send overdue reminders: {str(e)}",
        )


@router.post(
    "/api/invoices/import-batch",
    tags=["Invoices"],
    summary="Batch import verified unique invoices directly into the invoices ledger",
)
async def import_invoices_batch(
    payload: InvoiceBatchImportPayload,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
    _usage_guard: Tuple[User, UsageTracker] = Depends(check_usage_limit),
):
    """Directly creates and commits multiple verified invoices into PostgreSQL for the current user.
    Allows 1-click importing from the Duplicate Review Dashboard directly to the Invoices page.
    """
    if not payload.invoices:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No invoices provided in payload.",
        )

    uid = get_user_id(current_user)
    saved_invoices = []
    try:
        for item in payload.invoices:
            is_sched = bool(item.ai_reconciliation_scheduled)
            terms_days = item.payment_terms_days
            inv_date = None
            if item.invoice_date:
                try:
                    inv_date = datetime.strptime(item.invoice_date[:10], "%Y-%m-%d").date()
                except Exception:
                    inv_date = None

            if item.due_date:
                try:
                    parsed_date = datetime.strptime(item.due_date[:10], "%Y-%m-%d").date()
                except Exception:
                    parsed_date = None
            else:
                parsed_date = None

            if is_sched:
                inv_d, terms_d, due_d, recon_d = calculate_payment_terms_dates(
                    invoice_date=inv_date,
                    payment_terms_days=terms_days or 30,
                    due_date=parsed_date,
                )
            else:
                inv_d = inv_date
                terms_d = None
                due_d = parsed_date or inv_d or date.today()
                recon_d = None

            vendor_clean = item.vendor_name.strip() if item.vendor_name else "Unknown Vendor"
            clean_num = item.invoice_number.strip() if item.invoice_number else None
            notes = f"Invoice #{clean_num}" if clean_num else ""
            if item.description:
                notes = f"{notes} | {item.description}".strip(" |")

            new_inv = Invoice(
                user_id=uid,
                invoice_number=clean_num,
                vendor_name=vendor_clean,
                amount=round(float(item.amount), 2),
                ai_reconciliation_scheduled=is_sched,
                invoice_date=inv_d,
                payment_terms_days=terms_d,
                due_date=due_d,
                reconciliation_date=recon_d,
                status=item.status or InvoiceStatus.PENDING.value,
                reasoning="Imported from duplicate review dashboard.",
                resolution_notes=notes or None,
            )
            db.add(new_inv)
            saved_invoices.append(new_inv)

        await db.commit()
        for inv in saved_invoices:
            await db.refresh(inv)
            if not inv.invoice_number:
                inv.invoice_number = f"INV-{inv.id:04d}"
        await db.commit()

        # Increment monthly/trial usage counter
        if saved_invoices:
            await increment_user_invoice_usage(uid, db, count=len(saved_invoices))

        logger.info("Batch imported %d verified invoice(s) directly to Invoices table for user %d.", len(saved_invoices), uid)
        return {
            "success": True,
            "imported_count": len(saved_invoices),
            "message": f"Successfully imported {len(saved_invoices)} invoice(s) directly to Invoices page!",
            "invoice_ids": [inv.id for inv in saved_invoices],
        }
    except HTTPException:
        await db.rollback()
        raise
    except Exception as exc:
        await db.rollback()
        logger.error("Failed to batch import invoices: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to import invoices: {str(exc)}",
        )


# ---------------------------------------------------------
# Invoice Document Upload & Asynchronous AI Extraction
# ---------------------------------------------------------
TEMP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "temp")
os.makedirs(TEMP_DIR, exist_ok=True)
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".csv"}
ALLOWED_LEDGER_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".csv"}

# In-memory tracking for extraction tasks: provides self-healing when Celery worker is unavailable/stopped
IN_MEMORY_TASKS: Dict[str, Dict[str, Any]] = {}


def _run_local_extract(task_id: str, file_path: str, user_id: int = 1):
    """Fallback local executor that processes extraction directly when Celery is inactive."""
    logger.info("Starting local async extraction for task [%s] on file: %s (user_id=%s)", task_id, file_path, user_id)
    try:
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "PROGRESS"
            IN_MEMORY_TASKS[task_id]["message"] = "Processing document with PyMuPDF and AI Vision..."
        result = extract_and_persist_invoice(file_path, user_id=user_id)
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "SUCCESS"
            IN_MEMORY_TASKS[task_id]["message"] = "Invoice extracted and persisted to database with status='pending'."
            IN_MEMORY_TASKS[task_id]["result"] = result
            IN_MEMORY_TASKS[task_id]["completed_at"] = time.time()
        logger.info("Local extraction completed successfully for task [%s]", task_id)
    except Exception as exc:
        logger.error("Local extraction failed for task [%s]: %s", task_id, exc, exc_info=True)
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "FAILURE"
            IN_MEMORY_TASKS[task_id]["message"] = "AI invoice extraction encountered an error."
            IN_MEMORY_TASKS[task_id]["error"] = str(exc)
            IN_MEMORY_TASKS[task_id]["completed_at"] = time.time()


def _run_local_bank_extract(task_id: str, file_path: str, user_id: int = 1):
    """Fallback local executor that processes bank statement extraction directly when Celery is inactive."""
    logger.info("Starting local async bank extraction for task [%s] on file: %s (user_id=%s)", task_id, file_path, user_id)
    try:
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "PROGRESS"
            IN_MEMORY_TASKS[task_id]["message"] = "Processing bank statement with PyMuPDF & AI..."
        result = extract_and_persist_bank_statement(file_path, user_id=user_id)
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "SUCCESS"
            IN_MEMORY_TASKS[task_id]["message"] = (
                f"Successfully extracted {result.get('total_extracted', 0)} bank transaction(s) and persisted to ledger."
            )
            IN_MEMORY_TASKS[task_id]["result"] = result
            IN_MEMORY_TASKS[task_id]["completed_at"] = time.time()
        logger.info("Local bank extraction completed successfully for task [%s]", task_id)
    except Exception as exc:
        logger.error("Local bank extraction failed for task [%s]: %s", task_id, exc, exc_info=True)
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "FAILURE"
            IN_MEMORY_TASKS[task_id]["message"] = "AI bank statement extraction encountered an error."
            IN_MEMORY_TASKS[task_id]["error"] = str(exc)
            IN_MEMORY_TASKS[task_id]["completed_at"] = time.time()


@router.post(
    "/api/invoices/upload",
    response_model=UploadInvoiceResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["Invoices"],
    summary="Upload invoice file for async AI vision extraction",
)
@limiter.limit(UPLOAD_RATE_LIMIT)
async def upload_invoice(
    request: Request,
    file: UploadFile = File(...),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
    _usage_guard: Tuple[User, UsageTracker] = Depends(check_usage_limit),
):
    """Accepts an invoice document (PDF, PNG, JPG, JPEG), saves it to ./temp,
    triggers background extraction (via Celery if active, else direct thread pool runner),
    and returns 202 Accepted with a task_id.
    """
    uid = get_user_id(current_user)
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Supported formats: PDF, PNG, JPG, JPEG.",
        )

    # Generate safe unique filename stripped of any path traversal sequences
    clean_filename = os.path.basename(file.filename or "invoice")
    safe_name = f"{uuid.uuid4().hex}_{clean_filename}"
    file_path = os.path.join(TEMP_DIR, safe_name)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        logger.error("Failed to save uploaded file: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to store uploaded file: {str(e)}",
        )

    task_id = str(uuid.uuid4())
    IN_MEMORY_TASKS[task_id] = {
        "task_id": task_id,
        "status": "PROGRESS",
        "message": "Invoice received. Extracting text and vision with AI...",
        "file_path": file_path,
        "filename": file.filename or "invoice",
        "user_id": uid,
        "created_at": time.time(),
        "dispatched_to_celery": False,
    }

    # Check if a Celery worker is active
    celery_ready = False
    try:
        insp = celery_app.control.inspect(timeout=0.25)
        workers = insp.ping()
        if workers:
            celery_ready = True
    except Exception:
        celery_ready = False

    if celery_ready:
        try:
            extract_invoice_task.apply_async(args=[file_path, uid], task_id=task_id)
            IN_MEMORY_TASKS[task_id]["dispatched_to_celery"] = True
            logger.info("Enqueued Celery invoice extraction task [%s] for file: %s (user_id=%s)", task_id, file.filename, uid)
        except Exception as exc:
            logger.warning("Failed to dispatch Celery task: %s. Falling back to local runner.", exc)
            celery_ready = False

    if not celery_ready:
        # Fallback: Run in background thread pool immediately
        IN_MEMORY_TASKS[task_id]["local_running"] = True
        loop = asyncio.get_running_loop()
        loop.run_in_executor(None, _run_local_extract, task_id, file_path, uid)
        logger.info("Dispatched local background extraction task [%s] for file: %s (user_id=%s)", task_id, file.filename, uid)

    # Increment user monthly/trial invoice counter
    await increment_user_invoice_usage(uid, db, count=1)

    return UploadInvoiceResponse(
        task_id=task_id,
        status="PENDING",
        message="Invoice upload received. Async AI vision extraction started.",
        filename=file.filename or "invoice",
    )


@router.post(
    "/api/upload/bulk-invoices",
    response_model=BulkInvoiceResponse,
    tags=["Invoices", "Bulk PDF Ingestion"],
    summary="Blazing-fast hybrid text/vision concurrent PDF ingestion for bulk invoices",
)
@limiter.limit(UPLOAD_RATE_LIMIT)
async def upload_bulk_invoices(
    request: Request,
    file: UploadFile = File(..., description="Multi-page invoice PDF document"),
    max_concurrency: int = Query(15, ge=1, le=50, description="Max concurrent LLM requests to Fireworks AI"),
    persist_to_db: bool = Query(True, description="Whether to persist extracted invoices to PostgreSQL database"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
    _usage_guard: Tuple[User, UsageTracker] = Depends(check_usage_limit),
):
    """Optimized Bulk PDF Ingestion Pipeline:
    1. PDF Page Splitting & Regex Pre-filtering (PyMuPDF):
       - Drops blank pages or Terms & Conditions pages that lack 'Total', 'Amount', 'Date', or 'Invoice'.
    2. Hybrid Text/Vision Router:
       - Text length > 50 chars -> Standard, fast Qwen 2.5 Text LLM.
       - Text length <= 50 chars -> Render page to base64 image and route to Qwen 2.5 Vision LLM.
    3. Async Concurrent Processing:
       - Dispatches concurrent page extractions using asyncio.gather with Semaphore throttling.
       - Aggregates all extracted invoice JSON records into a single list.
    4. Fault Tolerance:
       - Per-page exception shielding ensures an error on one page never halts the batch.
    """
    uid = get_user_id(current_user)
    filename = file.filename or "bulk_invoices.pdf"
    ext = os.path.splitext(filename)[1].lower()
    if ext != ".pdf":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Bulk invoice extraction expects a PDF document.",
        )

    try:
        pdf_bytes = await file.read()
        if not pdf_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded PDF file is empty.",
            )

        # Run optimized hybrid async pipeline
        result = await run_hybrid_pdf_pipeline(
            pdf_bytes=pdf_bytes,
            filename=filename,
            max_concurrency=max_concurrency,
        )

        # Optionally persist to PostgreSQL invoices table
        if persist_to_db and result.invoices:
            try:
                saved_count = await persist_bulk_invoices_to_db(result.invoices, filename, user_id=uid)
                if saved_count > 0:
                    await increment_user_invoice_usage(uid, db, count=saved_count)
                logger.info("Persisted %d extracted bulk invoices to database for user %s.", saved_count, uid)
            except Exception as db_err:
                logger.error("Failed persisting bulk invoices to DB: %s", db_err, exc_info=True)

        return result

    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Bulk invoice extraction pipeline failed: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Bulk invoice extraction pipeline error: {str(exc)}",
        )


@router.get(
    "/api/tasks/{task_id}",
    response_model=TaskResponse,
    tags=["Async Tasks"],
    summary="Poll status of background extraction task",
)
async def get_task_status(
    task_id: str,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Returns the current state and result of the extraction task (PENDING, STARTED, PROGRESS, SUCCESS, FAILURE)."""
    # 1. Check in-memory task registry first
    mem_task = IN_MEMORY_TASKS.get(task_id)

    if mem_task:
        if mem_task.get("status") == "SUCCESS":
            return TaskResponse(
                task_id=task_id,
                status="SUCCESS",
                message=mem_task.get("message", "Invoice extracted and persisted to database with status='pending'."),
                result=mem_task.get("result"),
            )
        elif mem_task.get("status") == "FAILURE":
            return TaskResponse(
                task_id=task_id,
                status="FAILURE",
                message=mem_task.get("message", "AI invoice extraction encountered an error."),
                error=mem_task.get("error", "Task failed"),
            )

        # If it was dispatched to Celery, check Celery result
        if mem_task.get("dispatched_to_celery"):
            try:
                task = AsyncResult(task_id, app=celery_app)
                state = task.state
                if state == "SUCCESS":
                    mem_task["status"] = "SUCCESS"
                    mem_task["result"] = task.result
                    return TaskResponse(
                        task_id=task_id,
                        status="SUCCESS",
                        message="Invoice extracted and persisted to database with status='pending'.",
                        result=task.result,
                    )
                elif state == "FAILURE":
                    mem_task["status"] = "FAILURE"
                    mem_task["error"] = str(task.info or "Task failed")
                    return TaskResponse(
                        task_id=task_id,
                        status="FAILURE",
                        message="AI invoice extraction encountered an error.",
                        error=str(task.info or "Task failed"),
                    )
                elif state in ("STARTED", "PROGRESS"):
                    progress_meta = task.info if isinstance(task.info, dict) else {}
                    return TaskResponse(
                        task_id=task_id,
                        status="PROGRESS",
                        message=progress_meta.get("status", "PyMuPDF & AI Vision model extracting fields..."),
                    )
            except Exception as e:
                logger.warning("Celery status inspection error for task [%s]: %s", task_id, e)

        # Self-healing: ONLY if task was dispatched to Celery, but Celery worker didn't pick it up or failed
        # after a timeout (15s), fallback to local execution once.
        # NEVER re-trigger local execution if it was already dispatched locally or is already running!
        elapsed = time.time() - mem_task.get("created_at", time.time())
        file_path = mem_task.get("file_path")
        if (
            mem_task.get("dispatched_to_celery")
            and not mem_task.get("local_running")
            and mem_task.get("status") not in ("SUCCESS", "FAILURE")
            and elapsed > 15.0
            and file_path
            and os.path.exists(file_path)
        ):
            logger.warning(
                "Celery task [%s] has been unhandled for %0.1fs. Triggering local fallback execution.",
                task_id,
                elapsed,
            )
            mem_task["local_running"] = True
            mem_task["status"] = "PROGRESS"
            task_type = mem_task.get("task_type", "invoice")
            task_uid = mem_task.get("user_id", 1)
            loop = asyncio.get_running_loop()
            if task_type == "bank_statement":
                mem_task["message"] = "Extracting bank statement with PyMuPDF & AI..."
                loop.run_in_executor(None, _run_local_bank_extract, task_id, file_path, task_uid)
            else:
                mem_task["message"] = "Extracting document data with PyMuPDF and AI Vision..."
                loop.run_in_executor(None, _run_local_extract, task_id, file_path, task_uid)

        return TaskResponse(
            task_id=task_id,
            status=mem_task.get("status", "PROGRESS"),
            message=mem_task.get("message", "Processing document with AI..."),
        )

    # 2. Fall back to Celery AsyncResult (for older tasks or tasks started externally)
    try:
        task = AsyncResult(task_id, app=celery_app)
        state = task.state

        if state == "SUCCESS":
            return TaskResponse(
                task_id=task_id,
                status="SUCCESS",
                message="Invoice extracted and persisted to database with status='pending'.",
                result=task.result,
            )
        elif state == "FAILURE":
            return TaskResponse(
                task_id=task_id,
                status="FAILURE",
                message="AI invoice extraction encountered an error.",
                error=str(task.info or "Task failed"),
            )
        elif state in ("STARTED", "PROGRESS"):
            progress_meta = task.info if isinstance(task.info, dict) else {}
            return TaskResponse(
                task_id=task_id,
                status="PROGRESS",
                message=progress_meta.get("status", "PyMuPDF & AI Vision model extracting fields..."),
            )
        else:
            return TaskResponse(
                task_id=task_id,
                status="PROGRESS",
                message="Invoice task is queued and processing with PyMuPDF & AI Vision...",
            )
    except Exception as e:
        logger.error("Failed to fetch task status for %s: %s", task_id, e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error inspecting task: {str(e)}",
        )


