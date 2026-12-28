"""Celery delivery and durable progress for the single LangGraph engine."""
import asyncio
import json
import logging

from celery.exceptions import SoftTimeLimitExceeded
from sqlalchemy import select, update

from backend.db.database import AsyncSessionLocal, engine
from backend.db.reconciliation import ReconciliationRun as Run
from backend.reconciliation.ai_review import FireworksUnavailable
from .reconciliation_state import RUN_TIMEOUT, WORKER_HARD_SECONDS, WORKER_SOFT_SECONDS, expire_if_due

logger = logging.getLogger(__name__)
CANCEL_CHECK_SECONDS = 2


class RunStopped(Exception):
    """The API cancelled the run or already recorded its timeout."""


async def _claim(run_id):
    from backend.api.company_scope import can_access_company

    async with AsyncSessionLocal.begin() as db:
        job = await db.scalar(select(Run).where(Run.id == run_id).with_for_update())
        if not job or job.status != "queued" or expire_if_due(job):
            return None
        if job.company_id is not None and not await can_access_company(db, job.user_id, job.company_id):
            job.status, job.phase = "failed", "Company access required"
            return None
        job.status, job.phase = "running", "Reading invoices and receipts"
        return job


async def _run(job):
    from backend.reconciliation.agent import run_autonomous_agent

    active = (Run.id == job.id, Run.status == "running")

    async def progress(label):
        async with AsyncSessionLocal.begin() as db:
            changed = await db.scalar(update(Run).where(*active).values(phase=label).returning(Run.id))
            if not changed:
                raise RunStopped

    task = asyncio.create_task(run_autonomous_agent(
        job.user_id, job.company_id, progress=progress, run_id=job.id, **json.loads(job.settings)
    ))
    try:
        # A model call or database lock can delay the next progress callback.
        while not task.done():
            done, _ = await asyncio.wait({task}, timeout=CANCEL_CHECK_SECONDS)
            if not done:
                async with AsyncSessionLocal() as db:
                    if not await db.scalar(select(Run.id).where(*active)) and not task.done():
                        raise RunStopped
        await task
    finally:
        if not task.done():
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)


async def execute(run_id):
    expected = "queued"
    try:
        job = await _claim(run_id)
        if not job:
            return
        expected = "running"
        # Allow time for transaction rollback before Celery interrupts the process.
        await asyncio.wait_for(_run(job), timeout=WORKER_SOFT_SECONDS - 30)
    except RunStopped:
        return
    except Exception as exc:
        if isinstance(exc, FireworksUnavailable):
            phase = str(exc)[:100]
        elif isinstance(exc, (TimeoutError, SoftTimeLimitExceeded)):
            phase = RUN_TIMEOUT
        else:
            phase = "Reconciliation failed. No payment changes committed."
        async with AsyncSessionLocal.begin() as db:
            failed = await db.scalar(update(Run).where(Run.id == run_id, Run.status == expected)
                                     .values(status="failed", phase=phase).returning(Run.id))
        if failed:
            logger.error("Reconciliation %s failed (%s)", run_id, type(exc).__name__)
            raise


async def worker_run(run_id):
    try:
        await execute(run_id)
    finally:
        # Each Celery delivery owns its event loop.
        await engine.dispose()


def register(celery_app):
    @celery_app.task(name="reconcile_invoices", ignore_result=True,
                     time_limit=WORKER_HARD_SECONDS, soft_time_limit=WORKER_SOFT_SECONDS)
    def reconcile_invoices(run_id):
        asyncio.run(worker_run(run_id))
    return reconcile_invoices
