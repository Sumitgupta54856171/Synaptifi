"""backend/api/controllers/merge_search_controller.py - File merge/consolidation and AI Search Agent endpoints."""

import io
import logging
import os
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.ai.ai_search_agent import run_ai_search_agent
from backend.core.auth import get_current_user, get_user_id, verify_clerk_token
from backend.services.billing_service import require_feature
from backend.db.database import get_db
from backend.documents.merger import consolidate_files
from backend.db.models import User
from backend.api.schemas import AISearchQueryRequest, AISearchQueryResponse, MergeProcessResponse
from backend.core.rate_limiter import AI_RATE_LIMIT, limiter

logger = logging.getLogger('autocfo.controllers.merge_search')

router = APIRouter(tags=['File Merge & AI Search'])

# File Merge & Consolidation Endpoints
# ---------------------------------------------------------
@router.post(
    "/api/merge/process",
    response_model=MergeProcessResponse,
    tags=["File Merge"],
    summary="Consolidate 2 or more invoice or bank transaction files into a unified dataset",
)
async def process_file_merge(
    files: List[UploadFile] = File(...),
    merge_type: str = Form("invoices"),
    _feat_guard: User = Depends(require_feature("merge_invoice")),
):
    """Consolidates two or more CSV, PDF, or TSV files into a unified dataset and clean CSV.
    Supports 'invoices' and 'bank_ledger'.
    """
    clean_type = merge_type.strip().lower()
    if clean_type not in ("invoices", "bank_ledger"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid merge_type. Must be 'invoices' or 'bank_ledger'.",
        )

    if not files or len(files) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide at least 2 files to merge and consolidate.",
        )

    files_data = []
    for f in files:
        content = await f.read()
        filename = f.filename or "uploaded_file"
        files_data.append((filename, content))

    try:
        result = consolidate_files(files_data, merge_type=clean_type)
        return result
    except Exception as exc:
        logger.error("Failed to merge files: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to merge files: {str(exc)}",
        )


@router.post(
    "/api/merge/download-csv",
    tags=["File Merge"],
    summary="Merge 2 or more files and directly stream the consolidated CSV",
)
async def download_merged_csv(
    files: List[UploadFile] = File(...),
    merge_type: str = Form("invoices"),
    _feat_guard: User = Depends(require_feature("merge_invoice")),
):
    """Consolidates two or more files and immediately streams the clean, RFC 4180 compliant CSV file."""
    clean_type = merge_type.strip().lower()
    if clean_type not in ("invoices", "bank_ledger"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid merge_type. Must be 'invoices' or 'bank_ledger'.",
        )

    if not files or len(files) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide at least 2 files to merge.",
        )

    files_data: List[Tuple[str, bytes]] = []
    for f in files:
        content = await f.read()
        filename = f.filename or "uploaded_file"
        files_data.append((filename, content))

    try:
        result = consolidate_files(files_data, merge_type=clean_type)
        csv_content = result.get("csv_content", "")
        filename = f"merged_{clean_type}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"

        return Response(
            content=csv_content,
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Cache-Control": "no-cache",
                "X-Content-Type-Options": "nosniff",
            },
        )
    except Exception as exc:
        logger.error("Failed to generate merged CSV download: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate merged CSV: {str(exc)}",
        )


# ---------------------------------------------------------
# AI Search Agent Endpoints (Find Invoice & Financial Intel)
# ---------------------------------------------------------
@router.post(
    "/api/search/ai-query",
    response_model=AISearchQueryResponse,
    tags=["AI Search Agent"],
    summary="Natural language financial and invoice search agent",
)
@limiter.limit(AI_RATE_LIMIT)
async def query_ai_search(
    request: Request,
    payload: AISearchQueryRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Answers natural language queries about invoices, payment amounts ('payment kitni hai'),
    approval status ('kya sabhi approved hai ya nahi'), and fire/exception invoices ('fire invoice hai ya nahi').
    Supports queries in English, Hindi, and Hinglish for the authenticated user.
    """
    if not payload.query or not payload.query.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Search query cannot be empty.",
        )

    uid = None
    if current_user and not current_user.get("is_demo_session"):
        raw_uid = get_user_id(current_user)
        if raw_uid != 1:
            uid = raw_uid
    try:
        result = await run_ai_search_agent(
            db=db,
            query=payload.query.strip(),
            filters=payload.filters,
            user_id=uid,
        )
        return result
    except Exception as exc:
        logger.error("AI Search Agent error: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"AI Search Agent failed: {str(exc)}",
        )


@router.get(
    "/api/search/suggestions",
    tags=["AI Search Agent"],
    summary="Get recommended search queries in English and Hinglish",
)
async def get_search_suggestions():
    """Returns sample prompt questions for the AI Search Agent in English and Hinglish."""
    return [
        "Transaction ID 11 details & bank ledger match",
        "TXN-11 bank ledger record",
        "Acme Supplies 2026-09-15 payment kitni hai aur kya sabhi approved hai?",
        "Google vendor ki pending invoices kitni hai aur fire invoice hai ya nahi?",
        "AWS total payment kitni hai aur kya sabhi approved hai ya nahi?",
        "Kya koi exception ya unapproved invoice bachi hai?",
        "Total unpaid amount kitna hai aur kaunse vendors pending hain?",
        "Show all reconciled invoices and their matching bank ledger IDs",
    ]


# ---------------------------------------------------------
