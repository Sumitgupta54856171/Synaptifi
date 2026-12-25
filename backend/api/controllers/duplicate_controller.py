"""backend/api/controllers/duplicate_controller.py - Duplicate transactions review, CSV export, and ingestion."""

import asyncio
import csv
import io
import json
import logging
import os
import shutil
import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.auth import get_current_user, get_user_id, verify_clerk_token
from backend.services.billing_service import require_feature
from backend.db.database import get_db
from backend.reconciliation.duplicate_checker import check_duplicates_within_invoices, duplicate_checker_agent
from backend.documents.file_extractor import extract_invoices_from_document
from backend.db.models import Company, Transaction, TransactionStatus, User
from backend.services.rbac_service import get_active_company
from backend.api.schemas import ReviewActionPayload, TransactionIngestRequest, TransactionReviewResponse
from backend.workers.task_service import ALLOWED_EXTENSIONS, TEMP_DIR

logger = logging.getLogger('autocfo.controllers.duplicate')

router = APIRouter(tags=['Duplicate Review'])

# Module 2: Smart Duplicate Payment Review & Export Routes
# =========================================================

@router.get(
    "/api/transactions/review",
    response_model=List[TransactionReviewResponse],
    tags=["Duplicate Review"],
    summary="Fetch all transactions requiring human duplicate review",
)
async def get_transactions_needing_review(
    limit: int = Query(100, ge=1, le=500, description="Max items to return"),
    skip: int = Query(0, ge=0, description="Offset for pagination"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Fetches all transactions with status == 'needs_human_review' ordered by newest date for authenticated user."""
    uid = get_user_id(current_user)
    try:
        query = (
            select(Transaction)
            .where(
                Transaction.status == TransactionStatus.NEEDS_HUMAN_REVIEW.value,
                Transaction.user_id == uid,
            )
            .order_by(Transaction.date.desc(), Transaction.id.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await db.execute(query)
        return result.scalars().all()
    except Exception as exc:
        logger.error("Failed to fetch transactions review queue: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to load review queue.",
        )


@router.post(
    "/api/transactions/review/{tx_id}",
    response_model=TransactionReviewResponse,
    tags=["Duplicate Review"],
    summary="Approve or Reject a flagged duplicate transaction",
)
async def resolve_transaction_review(
    tx_id: int,
    payload: ReviewActionPayload,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Updates transaction status based on human reviewer action:
    - 'approve' -> status updated to 'auto_reconciled'
    - 'reject'  -> status updated to 'duplicate_rejected'
    """
    uid = get_user_id(current_user)
    clean_action = payload.action.strip().lower()
    if clean_action not in ("approve", "reject"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid action. Must be 'approve' or 'reject'.",
        )

    try:
        transaction = await db.get(Transaction, tx_id)
        if not transaction or (transaction.user_id and transaction.user_id != uid):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Transaction #{tx_id} not found.",
            )

        if transaction.status != TransactionStatus.NEEDS_HUMAN_REVIEW.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Transaction #{tx_id} is '{transaction.status}', not 'needs_human_review'.",
            )

        if clean_action == "approve":
            transaction.status = TransactionStatus.AUTO_RECONCILED.value
            decision_label = "[HUMAN APPROVED - NOT A DUPLICATE]"
        else:
            transaction.status = TransactionStatus.DUPLICATE_REJECTED.value
            decision_label = "[HUMAN REJECTED - DUPLICATE CONFIRMED]"

        audit_note = f" | {decision_label}: {payload.notes}" if payload.notes else f" | {decision_label}"
        transaction.reason = ((transaction.reason or "") + audit_note).strip(" |")

        await db.commit()
        await db.refresh(transaction)
        logger.info("Transaction #%d status updated to '%s' (user_id=%s)", tx_id, transaction.status, uid)
        return transaction

    except HTTPException:
        raise
    except Exception as exc:
        await db.rollback()
        logger.error("Failed to update transaction review for #%d: %s", tx_id, exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record review resolution: {str(exc)}",
        )


@router.get(
    "/api/transactions/export-csv",
    tags=["Duplicate Review"],
    summary="Download cleaned auto-reconciled invoices as a streamed CSV",
)
async def export_reconciled_transactions_csv(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Streams an RFC 4180 CSV file containing ONLY transactions with
    status == 'auto_reconciled' in the exact standard Invoices format for the authenticated user:
    Invoice Number,Vendor Name,Total Amount,Due Date,Description.
    This file can be directly re-uploaded to the Invoices page without manual editing.
    """
    uid = get_user_id(current_user)

    async def stream_csv_generator():
        # UTF-8 BOM so Microsoft Excel / Apple Numbers decode special characters
        yield "\ufeff"

        buffer = io.StringIO()
        writer = csv.writer(buffer)

        # Header row compatible with Invoices page
        writer.writerow([
            "Invoice Number",
            "Vendor Name",
            "Total Amount",
            "Due Date",
            "Description",
        ])
        yield buffer.getvalue()
        buffer.seek(0)
        buffer.truncate(0)

        # Stream query results using server-side async cursor
        query = (
            select(Transaction)
            .where(
                Transaction.status == TransactionStatus.AUTO_RECONCILED.value,
                Transaction.user_id == uid,
            )
            .order_by(Transaction.date.desc(), Transaction.id.desc())
        )

        stream = await db.stream_scalars(query)
        async for tx in stream:
            writer.writerow([
                f"INV-{tx.id:04d}",
                tx.vendor_name,
                f"{tx.amount:.2f}",
                tx.date.strftime("%Y-%m-%d") if tx.date else "",
                tx.reason or "Auto-reconciled unique invoice",
            ])
            yield buffer.getvalue()
            buffer.seek(0)
            buffer.truncate(0)

    filename = f"clean_invoices_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"

    return StreamingResponse(
        stream_csv_generator(),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-cache",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post(
    "/api/transactions/ingest",
    response_model=TransactionReviewResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Duplicate Review"],
    summary="Ingest a new transaction and run the LangGraph duplicate checker agent",
)
async def ingest_transaction(
    payload: TransactionIngestRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Ingests a transaction, runs duplicate_checker_agent across the last 48 hours,
    and persists with status 'needs_human_review' or 'auto_reconciled'.
    """
    uid = get_user_id(current_user)
    txn_date = payload.date or datetime.utcnow()

    # Create initial transaction in pending state
    new_tx = Transaction(
        user_id=uid,
        vendor_name=payload.vendor_name.strip(),
        amount=round(float(payload.amount), 2),
        date=txn_date,
        status=TransactionStatus.PENDING.value,
    )
    db.add(new_tx)
    await db.commit()
    await db.refresh(new_tx)

    # Execute LangGraph duplicate check agent
    try:
        initial_state = {
            "user_id": uid,
            "transaction": {
                "id": new_tx.id,
                "vendor_name": new_tx.vendor_name,
                "amount": new_tx.amount,
                "date": new_tx.date.isoformat(),
                "user_id": uid,
            },
            "status": "pending",
            "is_duplicate": False,
            "confidence_score": 0.0,
            "reason": "",
            "candidates_count": 0,
        }

        final_state = await duplicate_checker_agent.ainvoke(initial_state)

        new_tx.status = final_state.get("status", TransactionStatus.NEEDS_HUMAN_REVIEW.value)
        new_tx.confidence_score = final_state.get("confidence_score", 0.5)
        new_tx.reason = final_state.get("reason", "Evaluated by AI duplicate agent.")

        await db.commit()
        await db.refresh(new_tx)
        return new_tx

    except Exception as exc:
        logger.error("LangGraph agent error during ingest: %s", exc, exc_info=True)
        new_tx.status = TransactionStatus.NEEDS_HUMAN_REVIEW.value
        new_tx.reason = f"Duplicate check held for human review due to processing error: {str(exc)}"
        await db.commit()
        await db.refresh(new_tx)
        return new_tx


@router.post(
    "/api/transactions/upload-and-check",
    tags=["Duplicate Review"],
    summary="Upload invoice or receipt document (PDF, PNG, JPG), extract data via AI, and run LangGraph duplicate check",
)
async def upload_and_check_transaction(
    file: UploadFile = File(...),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
    _feat_guard: User = Depends(require_feature("duplicate_review")),
):
    """Accepts an invoice or receipt file (PDF, PNG, JPG, JPEG), extracts vendor, amount,
    and date using PyMuPDF + AI Vision, runs the LangGraph duplicate checker agent against the 48h
    lookback window, and persists to PostgreSQL. Zero manual data entry needed!
    """
    uid = get_user_id(current_user)
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Supported formats: PDF, PNG, JPG, JPEG.",
        )

    safe_name = f"{uuid.uuid4().hex}_{file.filename}"
    file_path = os.path.join(TEMP_DIR, safe_name)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        logger.error("Failed to save uploaded file: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to store uploaded document: {str(e)}",
        )

    created_transactions = []
    has_duplicates = False

    try:
        # Run AI extraction using PyMuPDF + AI Vision + CSV parser
        loop = asyncio.get_running_loop()
        extracted_invoices = await loop.run_in_executor(None, extract_invoices_from_document, file_path)

        if not extracted_invoices:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="AI Vision could not identify any transaction or invoice details in the uploaded document.",
            )

        # 1. Format raw invoices extracted from document
        raw_invoices = [
            {
                "vendor_name": (inv.vendor_name or "Unknown Vendor").strip(),
                "amount": round(float(inv.amount), 2),
                "due_date": inv.due_date,
                "invoice_date": getattr(inv, "invoice_date", inv.due_date),
                "page_number": inv.page_number,
                "invoice_number": inv.invoice_number,
                "currency": getattr(inv, "currency", "USD"),
                "customer_name": getattr(inv, "customer_name", None),
                "description": getattr(inv, "description", None),
                "service_period": getattr(inv, "service_period", None),
                "po_number": getattr(inv, "po_number", None),
            }
            for inv in extracted_invoices
        ]

        # 2. In-batch duplicate evaluation (Zero database lookback: evaluates strictly within the uploaded document using AI Model)
        evaluated_invoices = await check_duplicates_within_invoices(raw_invoices)
        duplicate_groups = evaluated_invoices.get("duplicate_groups", [])
        audit_summary = evaluated_invoices.get("summary", {})

        # 3. Persist transactions to database with accurate in-document review status
        db_records = []
        for item in evaluated_invoices:
            clean_date_str = item.get("invoice_date") or item.get("due_date", "2026-09-13")
            try:
                parsed_date = datetime.strptime(clean_date_str[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
            except Exception:
                parsed_date = datetime.utcnow().replace(tzinfo=timezone.utc)

            new_tx = Transaction(
                user_id=uid,
                vendor_name=item["vendor_name"],
                amount=item["amount"],
                date=parsed_date,
                status=item["status"],
                confidence_score=item.get("confidence_score", 1.0),
                reason=item.get("reason", "Evaluated in-document."),
            )
            db.add(new_tx)
            db_records.append(new_tx)

        await db.commit()
        for record in db_records:
            await db.refresh(record)

        # 4. Serialize response
        for i, tx in enumerate(db_records):
            eval_info = evaluated_invoices[i]
            clean_date_str = eval_info.get("invoice_date") or eval_info.get("due_date", tx.date.strftime("%Y-%m-%d"))
            created_transactions.append({
                "id": tx.id,
                "vendor_name": tx.vendor_name,
                "amount": tx.amount,
                "date": clean_date_str,
                "invoice_date": clean_date_str,
                "status": tx.status,
                "confidence_score": tx.confidence_score,
                "reason": tx.reason,
                "created_at": tx.created_at.isoformat(),
                "page_number": eval_info.get("page_number"),
                "invoice_number": eval_info.get("invoice_number"),
                "is_duplicate": eval_info.get("is_duplicate", False),
                "category": eval_info.get("category", "High-Confidence Duplicate" if tx.status == "needs_human_review" else "Unique"),
                "duplicate_group_id": eval_info.get("duplicate_group_id"),
                "duplicate_group_name": eval_info.get("duplicate_group_name"),
                "duplicate_of_pages": eval_info.get("duplicate_of_pages", []),
                "duplicate_of_page": eval_info.get("duplicate_of_page"),
                "duplicate_of_vendor": eval_info.get("duplicate_of_vendor"),
                "matching_fields": eval_info.get("matching_fields", []),
                "differing_fields": eval_info.get("differing_fields", []),
                "verification_checklist": eval_info.get("verification_checklist", ""),
                "currency": eval_info.get("currency", "USD"),
                "customer_name": eval_info.get("customer_name"),
                "description": eval_info.get("description"),
                "service_period": eval_info.get("service_period"),
                "po_number": eval_info.get("po_number"),
            })

        dup_count = sum(1 for tx in created_transactions if tx["status"] == TransactionStatus.NEEDS_HUMAN_REVIEW.value)
        unique_count = sum(1 for tx in created_transactions if tx["status"] == TransactionStatus.AUTO_RECONCILED.value)
        has_duplicates = dup_count > 0

        summary_msg = (
            f"AI extracted and evaluated {len(created_transactions)} invoice(s) within '{file.filename}'. "
            f"Found {dup_count} duplicate(s) and {unique_count} unique invoice(s)."
        )

        return {
            "success": True,
            "filename": file.filename,
            "total_extracted": len(created_transactions),
            "total_invoices_analyzed": audit_summary.get("total_invoices_analyzed", len(created_transactions)),
            "high_confidence_duplicates": audit_summary.get("high_confidence_duplicates", 0),
            "likely_duplicates": audit_summary.get("likely_duplicates", 0),
            "potential_duplicates": audit_summary.get("potential_duplicates", 0),
            "unique_invoices": audit_summary.get("unique_invoices", unique_count),
            "duplicate_count": dup_count,
            "unique_count": unique_count,
            "has_duplicates": has_duplicates,
            "overall_duplicate_risk": audit_summary.get("overall_duplicate_risk", "High" if has_duplicates else "Low"),
            "duplicate_groups": duplicate_groups,
            "transactions": created_transactions,
            "message": summary_msg,
        }

    finally:
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
            except OSError:
                pass


