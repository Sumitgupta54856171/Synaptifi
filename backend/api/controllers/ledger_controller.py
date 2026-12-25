"""backend/api/controllers/ledger_controller.py - Bank ledger transactions, summaries, batch import and statement upload."""

import asyncio
import logging
import os
import shutil
import time
import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.company_scope import selected_company
from backend.core.auth import get_current_user, get_user_id, verify_clerk_token
from backend.workers.celery_app import celery_app, extract_bank_statement_task
from backend.db.database import get_db
from backend.db.reconciliation import PaymentAllocation
from backend.db.models import BankLedger, Company, User
from backend.services.rbac_service import check_user_permission, get_active_company, log_audit_event, require_permission
from backend.api.schemas import (
    BankLedgerBatchImportPayload,
    BankLedgerBatchItem,
    BankLedgerCreate,
    BankLedgerResponse,
    BankLedgerSummaryResponse,
    UploadInvoiceResponse,
)
from backend.core.rate_limiter import UPLOAD_RATE_LIMIT, limiter
from backend.workers.task_service import (
    ALLOWED_LEDGER_EXTENSIONS,
    IN_MEMORY_TASKS,
    TEMP_DIR,
    _run_local_bank_extract,
)

logger = logging.getLogger('autocfo.controllers.ledger')

router = APIRouter(tags=['Bank Ledger'])

# ---------------------------------------------------------
# Bank Ledger Endpoints
# ---------------------------------------------------------
@router.post(
    "/api/ledger/",
    response_model=BankLedgerResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Bank Ledger"],
    summary="Add a bank transaction record",
)
async def add_ledger_entry(
    entry_in: BankLedgerCreate,
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Insert a bank transaction into the BankLedger scoped to active company."""
    uid = get_user_id(current_user)
    target_cid = await selected_company(request, db, uid)
    ref_clean = entry_in.reference_id.strip() if entry_in.reference_id else None
    desc_clean = entry_in.description.strip()
    brand = None
    try:
        from backend.ai.ai_entity_resolver import get_core_brand_async, extract_party_from_description
        party = extract_party_from_description(desc_clean)
        brand = await get_core_brand_async(party or desc_clean)
    except Exception:
        pass

    try:
        new_entry = BankLedger(
            user_id=uid,
            company_id=target_cid,
            reference_id=ref_clean,
            transaction_date=entry_in.transaction_date,
            received_amount=round(entry_in.received_amount, 2),
            description=desc_clean,
            ai_brand_extraction=brand or None,
            is_matched=False,
        )
        db.add(new_entry)
        await db.commit()
        await db.refresh(new_entry)

        if not new_entry.reference_id:
            new_entry.reference_id = f"TXN-{new_entry.id:04d}"
            await db.commit()
            await db.refresh(new_entry)

        logger.info("Recorded BankLedger [%s] (#%d): $%.2f - '%s' (user_id=%s, company_id=%s)", new_entry.reference_id, new_entry.id, new_entry.received_amount, new_entry.description, uid, target_cid)
        return new_entry
    except Exception as e:
        await db.rollback()
        logger.error("Failed to add ledger entry: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record bank transaction: {str(e)}",
        )


@router.get(
    "/api/ledger/summary",
    response_model=BankLedgerSummaryResponse,
    tags=["Bank Ledger"],
    summary="Get aggregated bank ledger summary statistics",
)
async def get_ledger_summary(
    request: Request,
    company_id: Optional[int] = Query(None, description="Optional company filter"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Return true database aggregated totals for bank deposits, matched, and unmatched transactions."""
    uid = get_user_id(current_user)
    target_cid = await selected_company(request, db, uid)
    scope_condition = and_(BankLedger.user_id == uid, BankLedger.company_id == target_cid)

    res = await db.execute(
        select(
            BankLedger.is_matched,
            func.count(BankLedger.id),
            func.coalesce(func.sum(BankLedger.received_amount), 0.0),
        )
        .where(scope_condition)
        .group_by(BankLedger.is_matched)
    )
    rows = res.all()
    matched_count = 0
    matched_amount = 0.0
    unmatched_count = 0
    unmatched_amount = 0.0

    for is_m, cnt, amt in rows:
        if is_m:
            matched_count = int(cnt)
            matched_amount = float(amt)
        else:
            unmatched_count = int(cnt)
            unmatched_amount = float(amt)

    total_count = matched_count + unmatched_count
    total_deposits = matched_amount + unmatched_amount

    return BankLedgerSummaryResponse(
        total_deposits=round(total_deposits, 2),
        total_transactions=total_count,
        matched_count=matched_count,
        matched_amount=round(matched_amount, 2),
        unmatched_count=unmatched_count,
        unmatched_amount=round(unmatched_amount, 2),
    )


@router.get(
    "/api/ledger/",
    response_model=List[BankLedgerResponse],
    tags=["Bank Ledger"],
    summary="List all bank ledger transactions",
)
async def list_ledger_entries(
    request: Request,
    is_matched: Optional[bool] = Query(None, description="Filter by matching status"),
    company_id: Optional[int] = Query(None, description="Optional company filter"),
    skip: int = Query(0, ge=0),
    limit: int = Query(2000, ge=1, le=50000),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve bank ledger records with optional matching status and company filter strictly for the authenticated user."""
    uid = get_user_id(current_user)
    target_cid = await selected_company(request, db, uid)
    scope_condition = and_(BankLedger.user_id == uid, BankLedger.company_id == target_cid)

    conditions = [scope_condition]
    if is_matched is not None:
        conditions.append(BankLedger.is_matched == is_matched)

    query = (
        select(BankLedger)
        .where(*conditions)
        .order_by(BankLedger.transaction_date.desc(), BankLedger.id.desc())
        .offset(skip)
        .limit(limit)
    )

    result = await db.execute(query)
    rows = list(result.scalars())
    shared = {row.id: row for row in rows if row.is_matched and not row.matched_invoice_id}
    if shared:
        parts = await db.scalars(select(PaymentAllocation).where(
            PaymentAllocation.ledger_id.in_(shared)).order_by(PaymentAllocation.invoice_id))
        for row in shared.values():
            row.allocations = []
        for part in parts:
            shared[part.ledger_id].allocations.append(
                {"invoice_id": part.invoice_id, "amount": part.amount_cents / 100})
    return rows


@router.post(
    "/api/ledger/import-batch",
    tags=["Bank Ledger"],
    summary="Batch import bank ledger transactions directly into PostgreSQL",
)
async def import_ledger_batch(
    payload: BankLedgerBatchImportPayload,
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Directly creates and commits multiple bank transactions into PostgreSQL bank_ledger."""
    if not payload.transactions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No bank transactions provided in payload.",
        )

    uid = get_user_id(current_user)
    target_cid = await selected_company(request, db, uid)

    saved_entries = []
    try:
        from backend.ai.ai_entity_resolver import resolve_core_brands_with_ai, extract_party_from_description, get_core_brand_async
        descs_to_resolve = [item.description.strip() for item in payload.transactions if item.description]
        parties_to_resolve = [extract_party_from_description(d) for d in descs_to_resolve if d]
        try:
            await resolve_core_brands_with_ai(descs_to_resolve + parties_to_resolve)
        except Exception:
            pass

        for item in payload.transactions:
            try:
                parsed_date = datetime.strptime(item.transaction_date, "%Y-%m-%d").date()
            except Exception:
                parsed_date = date.today()

            desc_clean = item.description.strip() if item.description else "Bank Transaction"
            ref_clean = item.reference_id.strip() if item.reference_id and item.reference_id.strip() else None
            if ref_clean:
                dup_q = select(BankLedger).where(
                    BankLedger.user_id == uid,
                    BankLedger.reference_id == ref_clean,
                )
                if target_cid:
                    dup_q = dup_q.where(BankLedger.company_id == target_cid)
                dup_chk = await db.execute(dup_q)
                if dup_chk.scalar_one_or_none():
                    continue

            party = extract_party_from_description(desc_clean)
            brand = await get_core_brand_async(party or desc_clean)

            entry = BankLedger(
                user_id=uid,
                company_id=target_cid,
                reference_id=ref_clean,
                transaction_date=parsed_date,
                received_amount=round(float(item.received_amount), 2),
                description=desc_clean,
                ai_brand_extraction=brand or None,
                is_matched=False,
            )
            db.add(entry)
            saved_entries.append(entry)

        await db.commit()
        for entry in saved_entries:
            if not entry.reference_id:
                entry.reference_id = f"TXN-{entry.id:04d}"
        await db.commit()

        logger.info("Batch imported %d bank ledger entries into PostgreSQL for user %s.", len(saved_entries), uid)
        return {
            "status": "success",
            "imported_count": len(saved_entries),
            "message": f"Successfully imported {len(saved_entries)} bank ledger records.",
        }
    except Exception as e:
        await db.rollback()
        logger.error("Failed to batch import bank ledger entries: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to batch import bank ledger entries: {str(e)}",
        )


@router.post(
    "/api/ledger/upload",
    response_model=UploadInvoiceResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["Bank Ledger"],
    summary="Upload bank statement document (PDF, CSV, image) for async AI extraction",
)
@limiter.limit(UPLOAD_RATE_LIMIT)
async def upload_bank_statement(
    request: Request,
    db: AsyncSession = Depends(get_db),
    file: UploadFile = File(...),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Accepts a bank statement (PDF, CSV, PNG, JPG, JPEG), saves it to ./temp,
    triggers background extraction (via Celery or direct runner), and returns 202 Accepted with a task_id.
    """
    uid = get_user_id(current_user)
    cid = await selected_company(request, db, uid)
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_LEDGER_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Supported formats: PDF, CSV, PNG, JPG, JPEG.",
        )

    # Generate safe unique filename stripped of any path traversal sequences
    clean_filename = os.path.basename(file.filename or "bank_statement")
    safe_name = f"{uuid.uuid4().hex}_{clean_filename}"
    file_path = os.path.join(TEMP_DIR, safe_name)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        logger.error("Failed to save uploaded statement file: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to store uploaded bank statement: {str(e)}",
        )

    task_id = str(uuid.uuid4())
    IN_MEMORY_TASKS[task_id] = {
        "task_id": task_id,
        "task_type": "bank_statement",
        "status": "PROGRESS",
        "message": "Bank statement received. Extracting deposits & transactions with AI...",
        "file_path": file_path,
        "filename": file.filename or "bank_statement",
        "user_id": uid,
        "company_id": cid,
        "created_at": time.time(),
        "dispatched_to_celery": False,
    }

    # Check if Celery worker is active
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
            extract_bank_statement_task.apply_async(args=[file_path, uid, cid], task_id=task_id)
            IN_MEMORY_TASKS[task_id]["dispatched_to_celery"] = True
            logger.info("Enqueued Celery bank statement task [%s] for file: %s (user_id=%s)", task_id, file.filename, uid)
        except Exception as exc:
            logger.warning("Failed to dispatch Celery bank task: %s. Falling back to local runner.", exc)
            celery_ready = False

    if not celery_ready:
        IN_MEMORY_TASKS[task_id]["local_running"] = True
        loop = asyncio.get_running_loop()
        loop.run_in_executor(None, _run_local_bank_extract, task_id, file_path, uid, cid)
        logger.info("Dispatched local background bank extraction task [%s] for file: %s (user_id=%s)", task_id, file.filename, uid)

    return UploadInvoiceResponse(
        task_id=task_id,
        status="PENDING",
        message="Bank statement upload received. Async AI transaction extraction started.",
        filename=file.filename or "bank_statement",
    )


