"""Transient SQLite and local tasks only. Never enqueue work on a real broker."""
import asyncio
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.api.controllers import reconciliation_jobs as jobs
from backend.api.schemas import RunReconciliationRequest
from backend.db.reconciliation import ReconciliationRun as Run
from backend.reconciliation import agent
from backend.reconciliation.ai_review import FireworksUnavailable
from backend.workers import reconciliation as worker
from backend.workers.reconciliation_state import QUEUE_SECONDS, QUEUE_TIMEOUT, RUN_SECONDS, RUN_TIMEOUT

TENANT = (4, None)


@pytest.fixture
async def db(monkeypatch, tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'jobs.db'}")
    async with engine.begin() as conn:
        await conn.run_sync(Run.__table__.create)
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(worker, "AsyncSessionLocal", sessions)
    monkeypatch.setattr(agent, "AsyncSessionLocal", sessions)
    monkeypatch.setattr(jobs.reconcile_invoices, "apply_async", Mock())
    async with sessions() as session:
        yield session
    await engine.dispose()


async def seed(db, status="queued", age=0):
    created = datetime.now(timezone.utc) - timedelta(seconds=age)
    db.add(Run(id="job", user_id=4, status=status, phase="Test", settings="{}", created_at=created))
    await db.commit()


@pytest.mark.parametrize("status,age,message", [
    ("queued", QUEUE_SECONDS, QUEUE_TIMEOUT), ("running", RUN_SECONDS, RUN_TIMEOUT)
])
async def test_poll_persists_timeout_and_rejects_late_delivery(db, monkeypatch, status, age, message):
    await seed(db, status, age)
    response = await jobs.poll("job", TENANT, db)
    assert (response["status"], response["phase"]) == ("failed", message)
    run = AsyncMock()
    monkeypatch.setattr(agent, "run_autonomous_agent", run)
    await worker.execute("job")
    run.assert_not_awaited()
    assert await jobs.cancel("job", TENANT, db) == response


async def test_worker_checks_queue_deadline_without_polling(db):
    await seed(db, age=QUEUE_SECONDS)
    await worker.execute("job")
    assert await db.scalar(select(Run.status)) == "failed"


async def test_cancel_is_scoped_and_idempotent(db):
    await seed(db)
    for tenant in ((4, 7), (9, None)):
        for endpoint in (jobs.cancel, jobs.poll):
            with pytest.raises(HTTPException) as error:
                await endpoint("job", tenant, db)
            assert error.value.status_code == 404
    first = await jobs.cancel("job", TENANT, db)
    assert first["status"] == "cancelled"
    assert await jobs.cancel("job", TENANT, db) == first


@pytest.mark.parametrize("late_action", ["progress", "error"])
async def test_cancel_wins_over_late_progress_or_failure(db, monkeypatch, late_action):
    async def race(*args, progress, **kwargs):
        await jobs.cancel("job", TENANT, db)
        if late_action == "error":
            raise RuntimeError("late error")
        await progress("Too late")
        pytest.fail("A cancelled run continued after reporting progress")

    await seed(db)
    monkeypatch.setattr(agent, "run_autonomous_agent", race)
    await worker.execute("job")
    response = await jobs.poll("job", TENANT, db)
    assert response["status"] == "cancelled"
    assert response["phase"].startswith("Cancelled")


async def test_cancel_interrupts_slow_agent_and_preserves_terminal_status(db, monkeypatch):
    started, stopped = asyncio.Event(), asyncio.Event()

    async def stalled(*args, progress, **kwargs):
        await progress("Test phase")
        started.set()
        try:
            await asyncio.Event().wait()
        finally:
            stopped.set()

    monkeypatch.setattr(agent, "run_autonomous_agent", stalled)
    monkeypatch.setattr(worker, "CANCEL_CHECK_SECONDS", 0.01)
    await seed(db)
    task = asyncio.create_task(worker.execute("job"))
    await asyncio.wait_for(started.wait(), 2)
    assert (await jobs.poll("job", TENANT, db))["phase"] == "Test phase"
    await jobs.cancel("job", TENANT, db)
    await asyncio.wait_for(task, 2)
    assert stopped.is_set()
    assert (await jobs.poll("job", TENANT, db))["status"] == "cancelled"


async def test_publish_failure_is_terminal(db):
    jobs.reconcile_invoices.apply_async.side_effect = ConnectionError()
    with pytest.raises(HTTPException) as error:
        await jobs.enqueue(RunReconciliationRequest(preview=True), TENANT, db)
    assert error.value.status_code == 503
    assert await db.scalar(select(Run.status)) == "failed"


@pytest.mark.parametrize("error,phase", [
    (RuntimeError("internal details"), "Reconciliation failed. No payment changes committed."),
    (FireworksUnavailable("Fireworks review incomplete."), "Fireworks review incomplete."),
    (TimeoutError("internal details"), RUN_TIMEOUT),
])
async def test_worker_failure_is_durable_and_sanitized(db, monkeypatch, error, phase):
    await seed(db)
    run = AsyncMock(side_effect=error)
    monkeypatch.setattr(agent, "run_autonomous_agent", run)
    with pytest.raises(type(error)):
        await worker.execute("job")
    response = await jobs.poll("job", TENANT, db)
    assert response["status"] == "failed"
    assert response["phase"] == phase


async def test_completed_run_is_immutable_and_not_executed_twice(db, monkeypatch):
    enqueued = await jobs.enqueue(RunReconciliationRequest(preview=True), TENANT, db)
    run_id = enqueued["id"]
    assert jobs.reconcile_invoices.apply_async.call_args.kwargs["task_id"] == run_id
    invoke = AsyncMock(return_value={"result": {"processed": 0}})
    monkeypatch.setattr(agent.agent_graph, "ainvoke", invoke)
    await worker.execute(run_id)
    await worker.execute(run_id)
    invoke.assert_awaited_once()
    response = await jobs.cancel(run_id, TENANT, db)
    assert response["status"] == "completed"
    assert response["result"]["preview"] is True
