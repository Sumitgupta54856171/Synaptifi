"""backend/api/controllers/fraud_controller.py - Controller for Fraud Detection & Anti-Impersonation."""

import asyncio
import csv
from datetime import date, datetime, timezone
import io
import json
import logging
import os
import re
import shutil
import uuid
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.paths import TEMP_DIR
from backend.core.auth import get_user_id, verify_clerk_token
from backend.db.database import get_db
from backend.documents.file_extractor import extract_invoices_from_document
from backend.services.fraud_detection_service import (
    evaluate_and_persist_fraud_batch,
    generate_clean_invoices_csv,
    import_clean_invoices_to_db,
    normalize_vendor_key,
    seed_default_vendors_if_needed,
)
from backend.db.models import FraudDetectionRecord, Invoice, InvoiceStatus, User, Vendor
from backend.services.rbac_service import get_active_company
from backend.api.schemas import (
    FraudCheckBatchRequest,
    FraudCheckBatchResponse,
    FraudDetectionSignal,
    FraudEvaluatedInvoice,
    FraudResolveRequest,
    FraudResolveResponse,
    ImportCleanInvoicesRequest,
    ImportCleanInvoicesResponse,
    VendorCreate,
    VendorResponse,
)

logger = logging.getLogger("autocfo.controllers.fraud")
router = APIRouter(prefix="/api/fraud-detection", tags=["Fraud Detection"])


async def _resolve_user_and_company(
    request: Request,
    current_user: Optional[Dict[str, Any]],
    db: AsyncSession,
) -> tuple[Optional[int], Optional[int]]:
    """Helper to safely resolve existing user ID and active company ID without foreign key errors."""
    uid = get_user_id(current_user)
    user = None
    if uid:
        user = await db.scalar(select(User).where(User.id == uid))
    if not user:
        user = await db.scalar(select(User).order_by(User.id.asc()).limit(1))

    valid_uid = user.id if user else None
    active_company = await get_active_company(request, user, db) if user else None
    active_company_id = active_company.id if active_company else None
    return valid_uid, active_company_id


@router.post(
    "/upload-and-check",
    response_model=FraudCheckBatchResponse,
    summary="Upload invoice document or CSV, extract details via AI Vision, and run 4-tier fraud detection",
)
async def upload_and_check_fraud_document(
    request: Request,
    file: UploadFile = File(...),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    valid_uid, active_company_id = await _resolve_user_and_company(request, current_user, db)

    ext = os.path.splitext(file.filename or "")[1].lower()
    allowed_fraud_exts = [".pdf", ".png", ".jpg", ".jpeg", ".csv"]
    if ext not in allowed_fraud_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Supported formats: PDF, PNG, JPG, JPEG, CSV.",
        )

    safe_name = f"fraud_{uuid.uuid4().hex}_{file.filename}"
    file_path = os.path.join(TEMP_DIR, safe_name)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        logger.error("Failed to store uploaded document: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to store uploaded document: {str(e)}",
        )

    try:
        raw_invoices = []
        if ext == ".csv":
            with open(file_path, "r", encoding="utf-8-sig", errors="ignore") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    c_row = {k.strip().lower(): v.strip() for k, v in row.items() if k}
                    vendor = (
                        c_row.get("vendor name")
                        or c_row.get("vendor")
                        or c_row.get("supplier")
                        or c_row.get("biller")
                        or "Unknown Vendor"
                    )
                    amt_str = (
                        c_row.get("total amount")
                        or c_row.get("amount")
                        or c_row.get("total")
                        or c_row.get("balance")
                        or "0.0"
                    )
                    clean_amt = float(re.sub(r"[^\d.]", "", amt_str) or 0.0)
                    inv_num = (
                        c_row.get("invoice number")
                        or c_row.get("invoice_number")
                        or c_row.get("invoice #")
                        or c_row.get("inv #")
                    )
                    due_d = (
                        c_row.get("due date")
                        or c_row.get("due_date")
                        or c_row.get("date")
                        or date.today().isoformat()
                    )
                    email = (
                        c_row.get("email")
                        or c_row.get("sender email")
                        or c_row.get("sender_email")
                        or c_row.get("vendor_email")
                    )
                    bank_acc = (
                        c_row.get("bank account")
                        or c_row.get("bank_account")
                        or c_row.get("account number")
                        or c_row.get("account_number")
                    )
                    routing = (
                        c_row.get("routing number")
                        or c_row.get("routing_number")
                        or c_row.get("routing")
                        or c_row.get("ifsc")
                    )
                    tax_id = (
                        c_row.get("tax id")
                        or c_row.get("tax_id")
                        or c_row.get("ein")
                        or c_row.get("gstin")
                        or c_row.get("vat")
                    )
                    address = (
                        c_row.get("address")
                        or c_row.get("physical address")
                        or c_row.get("physical_address")
                    )

                    raw_invoices.append({
                        "vendor_name": vendor,
                        "amount": clean_amt,
                        "invoice_number": inv_num,
                        "due_date": due_d,
                        "invoice_date": due_d,
                        "sender_email": email,
                        "bank_account_number": bank_acc,
                        "bank_routing_number": routing,
                        "tax_id": tax_id,
                        "physical_address": address,
                    })
        else:
            loop = asyncio.get_running_loop()
            extracted = await loop.run_in_executor(None, extract_invoices_from_document, file_path)
            for inv in extracted:
                raw_invoices.append({
                    "vendor_name": (inv.vendor_name or "Unknown Vendor").strip(),
                    "amount": round(float(inv.amount), 2),
                    "due_date": inv.due_date,
                    "invoice_date": getattr(inv, "invoice_date", inv.due_date),
                    "invoice_number": inv.invoice_number,
                    "sender_email": getattr(inv, "sender_email", None),
                    "bank_account_number": getattr(inv, "bank_account_number", None),
                    "bank_routing_number": getattr(inv, "bank_routing_number", None),
                    "bank_name": getattr(inv, "bank_name", None),
                    "tax_id": getattr(inv, "tax_id", None),
                    "physical_address": getattr(inv, "physical_address", None),
                })

        if not raw_invoices:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Could not extract any invoice records from the uploaded document.",
            )

        result = await evaluate_and_persist_fraud_batch(
            session=db,
            invoices=raw_invoices,
            user_id=valid_uid,
            company_id=active_company_id,
            filename=file.filename,
        )
        return result

    finally:
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except OSError:
                pass


@router.post(
    "/check-invoices",
    response_model=FraudCheckBatchResponse,
    summary="Evaluate a JSON batch of invoices for fraud signals",
)
async def check_invoices_for_fraud_endpoint(
    payload: FraudCheckBatchRequest,
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    valid_uid, active_company_id = await _resolve_user_and_company(request, current_user, db)

    result = await evaluate_and_persist_fraud_batch(
        session=db,
        invoices=payload.invoices,
        user_id=valid_uid,
        company_id=active_company_id,
        filename="Manual Batch",
    )
    return result


@router.post(
    "/scan-db-invoices",
    response_model=FraudCheckBatchResponse,
    summary="Scan all existing pending database invoices for fraud anomalies",
)
async def scan_db_invoices_for_fraud(
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    valid_uid, active_company_id = await _resolve_user_and_company(request, current_user, db)

    stmt = select(Invoice).where(
        Invoice.status == InvoiceStatus.PENDING.value
    ).order_by(Invoice.id.desc()).limit(100)

    if valid_uid:
        stmt = stmt.where(or_(Invoice.user_id == valid_uid, Invoice.user_id.is_(None)))
    if active_company_id:
        stmt = stmt.where(Invoice.company_id == active_company_id)

    res = await db.execute(stmt)
    invoices = res.scalars().all()

    raw_items = []
    for inv in invoices:
        raw_items.append({
            "vendor_name": inv.vendor_name,
            "amount": inv.amount,
            "invoice_number": inv.invoice_number or f"INV-{inv.id}",
            "due_date": inv.due_date.isoformat() if inv.due_date else date.today().isoformat(),
            "invoice_date": inv.invoice_date.isoformat() if inv.invoice_date else None,
            "sender_email": inv.vendor_email,
        })

    result = await evaluate_and_persist_fraud_batch(
        session=db,
        invoices=raw_items,
        user_id=valid_uid,
        company_id=active_company_id,
        filename="Database Pending Invoices",
    )
    return result


@router.get(
    "/records",
    response_model=List[FraudEvaluatedInvoice],
    summary="Retrieve previously audited fraud detection records",
)
async def get_fraud_detection_records(
    request: Request,
    status_filter: Optional[str] = Query(None, description="clean, quarantined, flagged_spoofed_sender, flagged_ghost_vendor, flagged_anomaly"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    valid_uid, active_company_id = await _resolve_user_and_company(request, current_user, db)

    stmt = select(FraudDetectionRecord).order_by(FraudDetectionRecord.id.desc()).limit(200)

    if valid_uid:
        stmt = stmt.where(or_(FraudDetectionRecord.user_id == valid_uid, FraudDetectionRecord.user_id.is_(None)))
    if active_company_id:
        stmt = stmt.where(FraudDetectionRecord.company_id == active_company_id)
    if status_filter:
        stmt = stmt.where(FraudDetectionRecord.status == status_filter)

    res = await db.execute(stmt)
    records = res.scalars().all()

    output = []
    for r in records:
        signals_list = []
        if r.fraud_signals:
            try:
                sig_raw = json.loads(r.fraud_signals)
                for s in sig_raw:
                    signals_list.append(FraudDetectionSignal(**s))
            except Exception:
                pass

        output.append(
            FraudEvaluatedInvoice(
                id=r.id,
                invoice_number=r.invoice_number,
                vendor_name=r.vendor_name,
                amount=r.amount,
                invoice_date=r.invoice_date.isoformat() if r.invoice_date else None,
                due_date=r.due_date.isoformat() if r.due_date else None,
                sender_email=r.sender_email,
                sender_domain=r.sender_domain,
                bank_account_number=r.bank_account_number,
                bank_routing_number=r.bank_routing_number,
                tax_id=r.tax_id,
                physical_address=r.physical_address,
                status=r.status,
                risk_level=r.risk_level,
                risk_score=r.risk_score,
                is_clean=r.status in ("clean", "resolved_clean"),
                signals=signals_list,
                reason=r.reason or "Evaluation complete.",
                recommendations=[r.remediation_notes] if r.remediation_notes else [],
                created_at=r.created_at.isoformat() if r.created_at else None,
            )
        )
    return output


@router.post(
    "/resolve/{record_id}",
    response_model=FraudResolveResponse,
    summary="CFO resolution for a flagged or quarantined invoice",
)
async def resolve_fraud_record(
    record_id: int,
    payload: FraudResolveRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(FraudDetectionRecord).where(FraudDetectionRecord.id == record_id))
    record = res.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Fraud record #{record_id} not found.")

    if payload.action == "quarantine":
        record.status = "quarantined"
        record.risk_level = "CRITICAL"
        record.risk_score = 95.0
        msg = f"Invoice #{record.invoice_number or record_id} quarantined. Payment blocked."
    elif payload.action == "approve_clean":
        record.status = "resolved_clean"
        record.risk_level = "LOW"
        record.risk_score = 0.0
        msg = f"Invoice #{record.invoice_number or record_id} approved as verified clean."
    elif payload.action == "dismiss":
        record.status = "dismissed"
        msg = f"Alert for Invoice #{record.invoice_number or record_id} dismissed."
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unknown action '{payload.action}'.")

    if payload.notes:
        record.remediation_notes = (record.remediation_notes or "") + f" [Resolved: {payload.notes}]"

    await db.commit()
    await db.refresh(record)

    eval_out = FraudEvaluatedInvoice(
        id=record.id,
        invoice_number=record.invoice_number,
        vendor_name=record.vendor_name,
        amount=record.amount,
        invoice_date=record.invoice_date.isoformat() if record.invoice_date else None,
        due_date=record.due_date.isoformat() if record.due_date else None,
        sender_email=record.sender_email,
        sender_domain=record.sender_domain,
        bank_account_number=record.bank_account_number,
        bank_routing_number=record.bank_routing_number,
        tax_id=record.tax_id,
        physical_address=record.physical_address,
        status=record.status,
        risk_level=record.risk_level,
        risk_score=record.risk_score,
        is_clean=record.status in ("clean", "resolved_clean"),
        signals=[],
        reason=record.reason or "",
        recommendations=[record.remediation_notes] if record.remediation_notes else [],
        created_at=record.created_at.isoformat() if record.created_at else None,
    )

    return FraudResolveResponse(success=True, message=msg, record=eval_out)


@router.get(
    "/export-clean-csv",
    summary="Download RFC 4180 CSV containing ONLY verified correct invoices",
)
async def export_clean_invoices_csv_endpoint(
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    valid_uid, active_company_id = await _resolve_user_and_company(request, current_user, db)

    csv_data, filename = await generate_clean_invoices_csv(
        session=db,
        user_id=valid_uid,
        company_id=active_company_id,
    )

    return StreamingResponse(
        io.StringIO(csv_data),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post(
    "/import-clean-invoices",
    response_model=ImportCleanInvoicesResponse,
    summary="1-Click batch import of verified clean invoices to Invoices page",
)
async def import_clean_invoices_endpoint(
    payload: ImportCleanInvoicesRequest,
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    valid_uid, active_company_id = await _resolve_user_and_company(request, current_user, db)

    count, message = await import_clean_invoices_to_db(
        session=db,
        user_id=valid_uid,
        company_id=active_company_id,
        records_to_import=payload.records,
    )
    return ImportCleanInvoicesResponse(success=True, imported_count=count, message=message)


@router.get(
    "/vendors",
    response_model=List[VendorResponse],
    summary="List trusted registered vendors for bank and domain validation",
)
async def get_registered_vendors(
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    valid_uid, active_company_id = await _resolve_user_and_company(request, current_user, db)

    # Seed system templates as universal templates (user_id=None)
    await seed_default_vendors_if_needed(db, user_id=None, company_id=None)

    stmt = select(Vendor).order_by(Vendor.name.asc())
    if valid_uid:
        stmt = stmt.where(or_(Vendor.user_id == valid_uid, Vendor.user_id.is_(None)))
    if active_company_id:
        stmt = stmt.where(or_(Vendor.company_id == active_company_id, Vendor.company_id.is_(None)))

    res = await db.execute(stmt)
    vendors = res.scalars().all()
    return vendors


@router.post(
    "/vendors",
    response_model=VendorResponse,
    summary="Add or update a trusted vendor in the registry",
)
async def create_or_update_vendor(
    payload: VendorCreate,
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    valid_uid, active_company_id = await _resolve_user_and_company(request, current_user, db)

    norm = normalize_vendor_key(payload.name)
    stmt = select(Vendor).where(
        or_(
            func.lower(Vendor.name) == payload.name.lower().strip(),
            Vendor.normalized_name == norm,
        )
    )
    if valid_uid:
        stmt = stmt.where(or_(Vendor.user_id == valid_uid, Vendor.user_id.is_(None)))
    res = await db.execute(stmt)
    existing = res.scalars().first()

    if existing:
        existing.official_domain = payload.official_domain or existing.official_domain
        existing.official_email = payload.official_email or existing.official_email
        existing.bank_name = payload.bank_name or existing.bank_name
        existing.bank_account_number = payload.bank_account_number or existing.bank_account_number
        existing.bank_routing_number = payload.bank_routing_number or existing.bank_routing_number
        existing.tax_id = payload.tax_id or existing.tax_id
        existing.physical_address = payload.physical_address or existing.physical_address
        existing.is_po_box = payload.is_po_box or False
        existing.historical_avg_amount = payload.historical_avg_amount or existing.historical_avg_amount
        existing.historical_invoice_count = payload.historical_invoice_count or existing.historical_invoice_count
        await db.commit()
        await db.refresh(existing)
        return existing

    new_v = Vendor(
        name=payload.name,
        normalized_name=norm,
        official_domain=payload.official_domain,
        official_email=payload.official_email,
        bank_name=payload.bank_name,
        bank_account_number=payload.bank_account_number,
        bank_routing_number=payload.bank_routing_number,
        tax_id=payload.tax_id,
        physical_address=payload.physical_address,
        is_po_box=payload.is_po_box or False,
        historical_avg_amount=payload.historical_avg_amount or 0.0,
        historical_invoice_count=payload.historical_invoice_count or 0,
        is_trusted=True if payload.is_trusted is None else payload.is_trusted,
        user_id=valid_uid,
        company_id=active_company_id,
    )
    db.add(new_v)
    await db.commit()
    await db.refresh(new_v)
    return new_v
