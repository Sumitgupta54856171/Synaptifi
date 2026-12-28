"""Exercise real LangChain invocations, substituting only the external LLM."""
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from langchain_core.tools import BaseTool
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.api.schemas import RunReconciliationRequest
from backend.db.database import Base
from backend.db.models import BankLedger, Invoice
from backend.db.reconciliation import PaymentAllocation, ReconciliationRun
from backend.reconciliation import agent, ai_review
from backend.reconciliation.book import Match
from backend.reconciliation.relationships import cache
from backend.reconciliation.tools import database_agent_tool, decision_tool, invoke
from backend.workers.reconciliation_state import RUN_SECONDS


@pytest.fixture
async def db(monkeypatch, approve_reconciliation):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(agent, "AsyncSessionLocal", factory)
    async with factory() as session:
        session.add(Invoice(user_id=4, amount=100, vendor_name="Acme", due_date=date.today()))
        for amount in (70, 30):
            session.add(BankLedger(user_id=4, received_amount=amount, description="Acme",
                                   transaction_date=date.today()))
        await session.commit()
        yield session
    await engine.dispose()


async def unchanged(db):
    db.expire_all()
    assert (await db.get(Invoice, 1)).status == "pending"
    assert await db.scalar(select(PaymentAllocation)) is None
    assert not any(await db.scalars(select(BankLedger.is_matched)))


async def test_database_tool_is_scoped_and_read_only(db):
    for owner, company in ((4, 6), (8, None)):
        db.add(Invoice(user_id=owner, company_id=company, amount=100,
                       vendor_name="Private", due_date=date.today()))
        db.add(BankLedger(user_id=owner, company_id=company, received_amount=100,
                          description="Private", transaction_date=date.today()))
    await db.commit()
    reader = database_agent_tool(db, 4, None, RunReconciliationRequest())
    assert isinstance(reader, BaseTool) and reader.args == {}
    with pytest.raises(ValidationError):
        await invoke(reader, uid=8, sql="SELECT 1")
    book = await invoke(reader)
    assert list(book.invoices) == [1] and set(book.payments) == {1, 2}
    assert not (db.new or db.dirty or db.deleted)
    reviewer = decision_tool(book)
    assert set(reviewer.args) == {"stage"}
    with pytest.raises(ValidationError):
        await reviewer.ainvoke({"stage": "payments", "amount": 1})


async def test_graph_invokes_tools_for_names_and_payments_in_preview(db, approve_reconciliation):
    (await db.get(BankLedger, 1)).description = "Acme Premium"
    await db.commit()
    approve_reconciliation.ainvoke.side_effect = [
        SimpleNamespace(content='{"decisions":[[0,"approve"]]}'),
        SimpleNamespace(content='{"decisions":[[0,"approve"]]}'),
    ]
    result = await agent.run_autonomous_agent(4, preview=True)
    assert result["tool_calls"] == {"database_agent": 1, "decision": 2}
    assert result["ai_requests"] == result["ai_responses"] == 2
    assert result["ai_aliases"] == result["ai_reviewed"] == result["paid"] == 1
    assert "AI verified name variant" in result["details"][0]["notes"]
    await unchanged(db)


async def test_read_only_snapshot_ignores_expired_link_until_reverified(db):
    now = datetime.now(timezone.utc)
    key = ("acme", "parent")
    await cache.remember(db, {key: "old"}, now - timedelta(days=5))
    await db.commit()
    reader = database_agent_tool(db, 4, None, RunReconciliationRequest())
    assert (await invoke(reader)).facts == {}
    assert await cache.cached(db, {"acme"}, now - timedelta(days=4), False) == {key: "old"}
    await cache.remember(db, {key: "new"}, now)
    assert (await invoke(reader)).facts == {key: "new"}


async def test_incomplete_second_batch_rolls_back_the_first(db, approve_reconciliation):
    for i in range(25):
        vendor = f"Fictional{i}"
        db.add(Invoice(user_id=4, amount=200+i, vendor_name=vendor, due_date=date.today()))
        db.add(BankLedger(user_id=4, received_amount=200+i, description=vendor,
                          transaction_date=date.today()))
    await db.commit()
    approve = approve_reconciliation.ainvoke.side_effect

    async def incomplete(messages, **kwargs):
        if '"structure": "split"' in messages[1][1]:
            return SimpleNamespace(content='{"decisions":[]}')
        return await approve(messages, **kwargs)

    approve_reconciliation.ainvoke.side_effect = incomplete
    with pytest.raises(ai_review.FireworksUnavailable):
        await agent.run_autonomous_agent(4)
    assert approve_reconciliation.ainvoke.await_count == 2
    assert set(await db.scalars(select(Invoice.status))) == {"pending"}
    await unchanged(db)


async def test_rejected_split_stays_free_and_retryable(db, approve_reconciliation):
    approve_reconciliation.ainvoke.side_effect = [
        SimpleNamespace(content='{"decisions":[[0,"identity_conflict"]]}'),
        SimpleNamespace(content='{"decisions":[[0,"approve"]]}'),
    ]
    result = await agent.run_autonomous_agent(4)
    assert result["exceptions"] == result["ai_reviewed"] == 1
    assert result["unallocated_count"] == 2 and result["paid"] == 0
    assert "conflicting payer" in result["details"][0]["notes"]
    assert await db.scalar(select(PaymentAllocation)) is None
    retry = await agent.run_autonomous_agent(4, retry_exceptions=True)
    assert retry["retried"] == retry["paid"] == 1


@pytest.mark.parametrize("content", [
    None, "bad JSON", '{"decisions":[]}', '{"decisions":[[0,"approve"],[0,"approve"]]}',
    '{"decisions":[[false,"approve"]]}', '{"decisions":[[5,"approve"]]}',
    '{"decisions":[[0,"paid"]]}', '{"decisions":[[0,"approve"]],"amount":1}',
])
async def test_invalid_or_missing_model_cannot_settle(db, monkeypatch, approve_reconciliation, content):
    if content is None:
        monkeypatch.setattr(ai_review.llm_provider, "get_fireworks_llm", lambda **kwargs: None)
    else:
        approve_reconciliation.ainvoke.side_effect = [SimpleNamespace(content=content)]
    with pytest.raises(ai_review.FireworksUnavailable):
        await agent.run_autonomous_agent(4)
    await unchanged(db)


async def test_unbalanced_proposal_never_reaches_llm(db, approve_reconciliation):
    book = await invoke(database_agent_tool(db, 4, None, RunReconciliationRequest()))
    book.record(Match((1,), (1,), "direct"))
    with pytest.raises(ValueError, match="do not balance"):
        await invoke(decision_tool(book), stage="payments")
    approve_reconciliation.ainvoke.assert_not_awaited()
    await unchanged(db)


@pytest.mark.parametrize("status,age", [("cancelled", 0), ("running", RUN_SECONDS)])
async def test_stale_final_job_check_rolls_back_allocations(db, status, age):
    job = ReconciliationRun(id="old", user_id=4, status=status, settings="{}", phase="Test",
                            created_at=datetime.now(timezone.utc) - timedelta(seconds=age))
    db.add(job)
    await db.commit()
    with pytest.raises(ValueError, match="Run state changed"):
        await agent.run_autonomous_agent(4, run_id="old")
    await unchanged(db)
