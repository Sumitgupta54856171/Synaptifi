"""Endpoints for the LangGraph workflow and its unallocated receipts queue."""
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select

from backend.api.company_scope import selected_company
from backend.api.schemas import BankLedgerResponse, RunReconciliationRequest
from backend.core.auth import get_user_id, verify_clerk_token
from backend.db.database import get_db
from backend.db.models import BankLedger
from backend.reconciliation.agent import run_autonomous_agent
from backend.reconciliation.ai_review import FireworksUnavailable
from backend.reconciliation.storage import free_payments

router = APIRouter(tags=["AI Agent"])


async def scope(request: Request, user=Depends(verify_clerk_token), db=Depends(get_db)):
    uid = get_user_id(user)
    return uid, await selected_company(request, db, uid)


@router.post("/api/agent/run-reconciliation")
async def run_reconciliation_endpoint(payload: RunReconciliationRequest | None = None, tenant=Depends(scope)):
    uid, company = tenant
    try:
        return await run_autonomous_agent(uid, company, **(payload.model_dump() if payload else {}))
    except FireworksUnavailable as exc:
        raise HTTPException(503, str(exc)) from exc


@router.post("/api/agent/trigger")
async def trigger_agent_post_endpoint(payload: RunReconciliationRequest | None = None, tenant=Depends(scope)):
    result = await run_reconciliation_endpoint(payload, tenant)
    return {key: result[key] for key in ("processed", "paid", "exceptions")}


@router.get("/api/agent/trigger")
async def trigger_agent_get_endpoint(tenant=Depends(scope)):
    return await trigger_agent_post_endpoint(None, tenant)


@router.get("/api/reconciliation/unallocated")
async def unallocated(tenant=Depends(scope), db=Depends(get_db), offset: int = Query(0, ge=0)):
    query = free_payments(*tenant)
    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    rows = await db.scalars(query.order_by(BankLedger.transaction_date.desc(), BankLedger.id.desc())
                            .offset(offset).limit(20))
    return {"total": total, "items": [BankLedgerResponse.model_validate(row) for row in rows]}
