"""LangGraph controls every phase. Only the final node writes payment decisions."""
import json
import httpx
from datetime import datetime, timezone
from typing import TypedDict, Callable, Awaitable

from langgraph.graph import END, START, StateGraph
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.schemas import RunReconciliationRequest
from backend.db.database import AsyncSessionLocal
from backend.db.reconciliation import ReconciliationRun
from backend.workers.reconciliation_state import is_expired
from .book import Book
from .matching import match_named, match_value
from .partials import add_installments, complete_balances, protect_balances
from .relationships import cache
from .storage import persist
from .tools import database_agent_tool, decision_tool, invoke


class AgentState(TypedDict, total=False):
    db: AsyncSession
    uid: int
    company: int | None
    options: RunReconciliationRequest
    book: Book
    result: dict
    progress: Callable[[str], Awaitable[None]] | None


async def report(state, label):
    if state.get("progress"):
        await state["progress"](label)


async def snapshot(state):
    await report(state, "Database agent · reading invoices and receipts")
    reader = database_agent_tool(state["db"], state["uid"], state["company"], state["options"])
    return {"book": await invoke(reader)}


async def identity(state):
    await report(state, "Decision tool · checking merchant identities with Fireworks")
    book = await invoke(decision_tool(state["book"]), stage="identity")
    protect_balances(book)
    return {"book": book}


async def evidence(state):
    await report(state, "Decision tool · reviewing proposed payments with Fireworks")
    return {"book": await invoke(decision_tool(state["book"]), stage="payments")}


async def relationships(state):
    await report(state, "Verifying public ownership records")
    book = state["book"]
    vendors = {book.vendors[i] for i in book.remaining()}
    labels = {book.merchants[p] for p in book.available()}
    unknown = {v for v in vendors if labels - {v} - {p for child, p in book.facts if child == v}}
    try:
        facts = await cache.discover(unknown, labels) if unknown else {}
    except (httpx.HTTPError, TimeoutError) as exc:
        code = f" (HTTP {exc.response.status_code})" if isinstance(exc, httpx.HTTPStatusError) else ""
        book.warnings.append(f"Wikidata unavailable{code}. No new ownership links verified.")
        return {"book": book}
    fresh = {pair: source for pair, source in facts.items() if pair not in book.facts}
    if fresh:
        if not book.options.preview:
            await cache.remember(state["db"], fresh, datetime.now(timezone.utc))
        book.facts.update(fresh)
        book.reserved.difference_update(book.protected)
        protect_balances(book)
        match_named(book, "corporate")
    return {"book": book}


def phase(action, switch=None):
    async def execute(state):
        await report(state, {"match_by_value":"Checking exact amounts", "complete_partials":"Checking open balances",
                             "detect_partials":"Checking new partial payments"}.get(switch, "Matching receipts and splits"))
        book = state["book"]
        if not switch or getattr(book.options, switch):
            action(book)
        return {"book": book}
    return execute


async def finish(state):
    await report(state, "Preparing outcome and audit details")
    return {"result": await persist(state["db"], state["book"])}


def build_graph():
    graph = StateGraph(AgentState)
    graph.add_node("snapshot", snapshot)
    graph.add_node("fireworks_identity", identity)
    graph.add_node("fireworks_review", evidence)
    graph.add_node("direct", phase(lambda book: match_named(book, "direct")))
    graph.add_node("corporate", relationships)
    graph.add_node("value", phase(match_value, "match_by_value"))
    graph.add_node("outstanding", phase(complete_balances, "complete_partials"))
    graph.add_node("partial", phase(add_installments, "detect_partials"))
    graph.add_node("exceptions_and_audit", finish)
    graph.add_edge(START, "snapshot")
    graph.add_edge("snapshot", "fireworks_identity")
    graph.add_edge("fireworks_identity", "direct")
    graph.add_conditional_edges("direct", lambda state:
        "corporate" if state["options"].verify_relationships else "value")
    graph.add_edge("corporate", "value")
    graph.add_edge("value", "outstanding")
    graph.add_edge("outstanding", "partial")
    graph.add_edge("partial", "fireworks_review")
    graph.add_edge("fireworks_review", "exceptions_and_audit")
    graph.add_edge("exceptions_and_audit", END)
    return graph.compile()


agent_graph = build_graph()


async def run_autonomous_agent(user_id: int, company_id: int | None = None, *, progress=None, run_id=None, **settings):
    if not user_id:
        raise ValueError("A user scope is required")
    options = RunReconciliationRequest(**settings)
    async with AsyncSessionLocal.begin() as db:
        output = await agent_graph.ainvoke(
            {"db": db, "uid": user_id, "company": company_id, "options": options, "progress": progress}
        )
        result = output["result"]
        result["preview"] = options.preview
        if run_id:
            job = await db.get(ReconciliationRun, run_id, with_for_update=True)
            if (not job or is_expired(job)
                    or (job.user_id, job.company_id, job.status) != (user_id, company_id, "running")):
                raise ValueError("Run state changed")
            job.status, job.phase = "completed", "Finished"
            job.result = json.dumps(result)
        return result
