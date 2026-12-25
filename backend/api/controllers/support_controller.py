"""backend/api/controllers/support_controller.py - Customer support tickets, attachments & AI helpdesk chat."""

import logging
import os
import re
import shutil
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.auth import get_current_user, get_user_id, verify_clerk_token
from backend.db.database import get_db
from backend.db.models import SupportTicket, User
from backend.api.schemas import (
    SupportChatRequest,
    SupportChatResponse,
    SupportTicketCreate,
    SupportTicketListResponse,
    SupportTicketResponse,
)
from backend.core.rate_limiter import AI_RATE_LIMIT, UPLOAD_RATE_LIMIT, limiter
from backend.ai.support_agent import compute_ticket_sla, process_support_query

logger = logging.getLogger('autocfo.controllers.support')

router = APIRouter(tags=['Support & AI Helpdesk'])

# ============================================================================
# CUSTOMER SUPPORT & AI HELPDESK (24-48H SLA & STRICT APPLICATION GUARDRAILS)
# ============================================================================
SUPPORT_UPLOAD_DIR = os.getenv("SUPPORT_UPLOAD_DIR", "./data/support_uploads")
os.makedirs(SUPPORT_UPLOAD_DIR, exist_ok=True)


@router.post(
    "/api/support/tickets",
    response_model=SupportTicketResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Support"],
    summary="Submit a customer support ticket with file attachment and 24-48h SLA response deadline",
)
@limiter.limit(UPLOAD_RATE_LIMIT)
async def create_support_ticket(
    request: Request,
    subject: str = Form(..., min_length=3, max_length=255, description="Issue summary"),
    category: str = Form("general", description="reconciliation, 5_layer_fees, duplicate_review, billing_subscription, general"),
    priority: str = Form("medium", description="critical (24h), high (24h), medium (48h), low (48h)"),
    message: str = Form(..., min_length=10, description="Detailed problem description"),
    file: Optional[UploadFile] = File(None, description="Optional invoice PDF, bank CSV, or screenshot"),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Creates a support ticket, computes guaranteed 24-48h SLA deadline, stores attachment,
    and runs the AI Support Specialist for an instant preliminary diagnosis.
    """
    uid = get_user_id(current_user) if current_user else 1
    user_email = (current_user.get("email") if current_user else None) or "user@synaptifi.com"

    user_stmt = select(User).where(User.id == uid)
    user_res = await db.execute(user_stmt)
    db_user = user_res.scalars().first()
    if db_user and db_user.email:
        user_email = db_user.email

    date_str = datetime.now(timezone.utc).strftime("%Y%m%d")
    ticket_number = f"SYN-TICK-{date_str}-{uuid.uuid4().hex[:6].upper()}"

    expected_sla_hours, sla_deadline = compute_ticket_sla(priority)

    attachment_filename: Optional[str] = None
    attachment_url: Optional[str] = None

    if file and file.filename:
        ext = os.path.splitext(file.filename)[1].lower()
        allowed_exts = {".pdf", ".csv", ".tsv", ".txt", ".png", ".jpg", ".jpeg", ".xlsx", ".docx", ".zip", ".log"}
        if ext not in allowed_exts:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported attachment format '{ext}'. Allowed formats: PDF, CSV, TSV, TXT, PNG, JPG, JPEG, XLSX, DOCX, ZIP, LOG.",
            )

        safe_clean_name = re.sub(r"[^a-zA-Z0-9_.-]", "_", file.filename)
        stored_name = f"{ticket_number}_{safe_clean_name}"
        dest_path = os.path.join(SUPPORT_UPLOAD_DIR, stored_name)

        try:
            with open(dest_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            attachment_filename = file.filename
            attachment_url = f"/api/support/tickets/{ticket_number}/attachment"
        except Exception as exc:
            logger.error("Failed to store ticket attachment: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to persist file attachment: {str(exc)}",
            )

    # Run AI Support Specialist for immediate automated assistance
    ai_suggestion: Optional[str] = None
    try:
        query_text = f"{subject}. Details: {message}"
        ai_res = await process_support_query(query_text, category=category)
        if ai_res.get("in_scope"):
            ai_suggestion = ai_res.get("answer")
    except Exception as exc:
        logger.warning("Error running preliminary AI support diagnostic: %s", exc)

    ticket = SupportTicket(
        ticket_number=ticket_number,
        user_id=uid,
        user_email=user_email,
        subject=subject.strip(),
        category=category.strip(),
        priority=priority.strip().lower(),
        message=message.strip(),
        attachment_filename=attachment_filename,
        attachment_url=attachment_url,
        status="open",
        expected_sla_hours=expected_sla_hours,
        sla_deadline=sla_deadline,
        ai_response=ai_suggestion,
        human_notes=None,
    )
    db.add(ticket)
    await db.commit()
    await db.refresh(ticket)

    now = datetime.now(timezone.utc)
    remaining = max(0.0, round((ticket.sla_deadline - now).total_seconds() / 3600.0, 1))
    sla_status = "within_sla" if remaining > 6 else ("approaching_sla" if remaining > 0 else "breached")

    return SupportTicketResponse(
        id=ticket.id,
        ticket_number=ticket.ticket_number,
        user_id=ticket.user_id,
        user_email=ticket.user_email,
        subject=ticket.subject,
        category=ticket.category,
        priority=ticket.priority,
        message=ticket.message,
        attachment_filename=ticket.attachment_filename,
        attachment_url=ticket.attachment_url,
        status=ticket.status,
        expected_sla_hours=ticket.expected_sla_hours,
        sla_deadline=ticket.sla_deadline,
        ai_response=ticket.ai_response,
        human_notes=ticket.human_notes,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        time_remaining_hours=remaining,
        sla_status=sla_status,
    )


@router.get(
    "/api/support/tickets",
    response_model=SupportTicketListResponse,
    tags=["Support"],
    summary="List support tickets with SLA countdowns",
)
async def list_support_tickets(
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
    db: AsyncSession = Depends(get_db),
):
    """Returns all support tickets for the current authenticated user with active SLA tracking."""
    uid = get_user_id(current_user) if current_user else 1

    stmt = select(SupportTicket).where(SupportTicket.user_id == uid).order_by(SupportTicket.created_at.desc())
    res = await db.execute(stmt)
    tickets = res.scalars().all()

    now = datetime.now(timezone.utc)
    items: List[SupportTicketResponse] = []
    open_count = 0
    sla_24h_count = 0
    sla_48h_count = 0

    for t in tickets:
        if t.status in ("open", "in_progress"):
            open_count += 1
        if t.expected_sla_hours <= 24:
            sla_24h_count += 1
        else:
            sla_48h_count += 1

        rem = max(0.0, round((t.sla_deadline - now).total_seconds() / 3600.0, 1))
        if t.status == "resolved":
            st = "resolved"
        elif rem <= 0:
            st = "breached"
        elif rem <= 6:
            st = "approaching_sla"
        else:
            st = "within_sla"

        items.append(
            SupportTicketResponse(
                id=t.id,
                ticket_number=t.ticket_number,
                user_id=t.user_id,
                user_email=t.user_email,
                subject=t.subject,
                category=t.category,
                priority=t.priority,
                message=t.message,
                attachment_filename=t.attachment_filename,
                attachment_url=t.attachment_url,
                status=t.status,
                expected_sla_hours=t.expected_sla_hours,
                sla_deadline=t.sla_deadline,
                ai_response=t.ai_response,
                human_notes=t.human_notes,
                created_at=t.created_at,
                updated_at=t.updated_at,
                time_remaining_hours=rem,
                sla_status=st,
            )
        )

    return SupportTicketListResponse(
        items=items,
        total_count=len(items),
        open_count=open_count,
        sla_24h_count=sla_24h_count,
        sla_48h_count=sla_48h_count,
    )


@router.get(
    "/api/support/tickets/{ticket_number}/attachment",
    tags=["Support"],
    summary="Download or preview support ticket attachment",
)
async def download_ticket_attachment(
    ticket_number: str,
    db: AsyncSession = Depends(get_db),
):
    """Streams the stored file attachment for a given ticket."""
    stmt = select(SupportTicket).where(SupportTicket.ticket_number == ticket_number)
    res = await db.execute(stmt)
    ticket = res.scalars().first()

    if not ticket or not ticket.attachment_filename:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No attachment found for the specified support ticket.",
        )

    # Locate the file on disk in SUPPORT_UPLOAD_DIR
    target_prefix = f"{ticket_number}_"
    matched_path = None
    if os.path.exists(SUPPORT_UPLOAD_DIR):
        for fname in os.listdir(SUPPORT_UPLOAD_DIR):
            if fname.startswith(target_prefix):
                matched_path = os.path.join(SUPPORT_UPLOAD_DIR, fname)
                break

    if not matched_path or not os.path.exists(matched_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The attachment file could not be found on storage.",
        )

    return FileResponse(
        path=matched_path,
        filename=ticket.attachment_filename,
        media_type="application/octet-stream",
    )


@router.post(
    "/api/support/chat",
    response_model=SupportChatResponse,
    tags=["Support"],
    summary="Live interactive chat with AI Support Agent (Strictly scoped to SynaptiFi application)",
)
@limiter.limit(AI_RATE_LIMIT)
async def support_chat_endpoint(
    request: Request,
    payload: SupportChatRequest,
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    """Live interactive chat with AI Support Agent.
    Strictly guardrailed: inquiries outside the SynaptiFi application domain are strictly refused.
    """
    result = await process_support_query(payload.query, category=payload.category)
    return SupportChatResponse(**result)


