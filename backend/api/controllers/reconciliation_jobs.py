"""Queue, inspect and cancel reconciliation runs within the selected tenant."""
import asyncio
import json
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select

from backend.api.schemas import RunReconciliationRequest
from backend.db.database import get_db
from backend.db.reconciliation import ReconciliationRun as Run
from backend.workers.celery_app import reconcile_invoices
from backend.workers.reconciliation_state import QUEUE_SECONDS, expire_if_due, is_expired
from .agent_controller import scope

router = APIRouter(prefix="/api/reconciliation/runs", tags=["AI Agent"])


async def _get_run(db, tenant, run_id, *, lock=False):
    uid, company = tenant
    query = select(Run).where(Run.id == run_id, Run.user_id == uid, Run.company_id == company)
    if lock:
        query = query.with_for_update()
    job = await db.scalar(query.execution_options(populate_existing=True))
    if not job:
        raise HTTPException(404, "Run not found")
    return job


def _snapshot(job):
    return {"id": job.id, "status": job.status, "phase": job.phase,
            "result": json.loads(job.result) if job.result else None}


@router.post("", status_code=202)
async def enqueue(payload: RunReconciliationRequest, tenant=Depends(scope), db=Depends(get_db)):
    uid, company = tenant
    now = datetime.now(timezone.utc)
    await db.execute(delete(Run).where(Run.created_at < now - timedelta(days=1)))
    job = Run(id=str(uuid4()), user_id=uid, company_id=company, created_at=now,
              settings=payload.model_dump_json(), status="queued", phase="Waiting for Celery")
    db.add(job)
    await db.commit()
    try:
        publish = asyncio.to_thread(
            reconcile_invoices.apply_async, args=[job.id], task_id=job.id,
            expires=now + timedelta(seconds=QUEUE_SECONDS), retry=False,
        )
        await asyncio.wait_for(publish, timeout=8)
    except Exception:
        # Delivery may have succeeded even if we lost the broker's response.
        job = await _get_run(db, tenant, job.id, lock=True)
        if job.status == "queued":
            job.status, job.phase = "failed", "Queue unavailable"
            await db.commit()
            raise HTTPException(503, "RabbitMQ is unavailable. Please check the reconciliation worker.")
    return _snapshot(job)


@router.get("/{run_id}")
async def poll(run_id: str, tenant=Depends(scope), db=Depends(get_db)):
    job = await _get_run(db, tenant, run_id)
    if is_expired(job):
        job = await _get_run(db, tenant, run_id, lock=True)
        expire_if_due(job)
        await db.commit()
    return _snapshot(job)


@router.post("/{run_id}/cancel")
async def cancel(run_id: str, tenant=Depends(scope), db=Depends(get_db)):
    # The final payment transaction checks this row under the same lock.
    job = await _get_run(db, tenant, run_id, lock=True)
    if job.status in ("queued", "running"):
        job.status, job.phase = "cancelled", "Cancelled. No payment changes committed."
    await db.commit()
    return _snapshot(job)
