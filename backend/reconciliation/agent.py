"""LangGraph controls every phase. Only the final node writes payment decisions."""
from datetime import datetime, timezone
from typing import TypedDict

from langgraph.graph import END, START, StateGraph
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.schemas import RunReconciliationRequest
from backend.db.database import AsyncSessionLocal
from .book import Book
from .matching import match_named, match_value
from .partials import add_installments, complete_balances, protect_balances
from .relationships import cache
from .storage import load, persist


class AgentState(TypedDict, total=False):
    db: AsyncSession
    uid: int
    company: int | None
    options: RunReconciliationRequest
    book: Book
    result: dict


async def snapshot(state):
    book = await load(state["db"], state["uid"], state["company"], state["options"])
    if book.options.verify_relationships:
        book.facts = await cache.cached(state["db"], set(book.vendors.values()), datetime.now(timezone.utc))
    protect_balances(book)
    return {"book": book}


async def relationships(state):
    book = state["book"]
    vendors = {book.vendors[i] for i in book.remaining()}
    labels = {book.merchants[p] for p in book.available()}
    unknown = {v for v in vendors if labels - {v} - {p for child, p in book.facts if child == v}}
    facts = await cache.discover(unknown, labels) if unknown else {}
    fresh = {pair: source for pair, source in facts.items() if pair not in book.facts}
    if fresh:
        await cache.remember(state["db"], fresh, datetime.now(timezone.utc))
        book.facts.update(fresh)
        book.reserved.difference_update(book.protected)
        protect_balances(book)
        match_named(book, "corporate")
    return {"book": book}


def phase(action, switch=None):
    def execute(state):
        book = state["book"]
        if not switch or getattr(book.options, switch):
            action(book)
        return {"book": book}
    return execute


async def finish(state):
    return {"result": await persist(state["db"], state["book"])}


def build_graph():
    graph = StateGraph(AgentState)
    graph.add_node("snapshot", snapshot)
    graph.add_node("direct", phase(lambda book: match_named(book, "direct")))
    graph.add_node("corporate", relationships)
    graph.add_node("value", phase(match_value, "match_by_value"))
    graph.add_node("outstanding", phase(complete_balances, "complete_partials"))
    graph.add_node("partial", phase(add_installments, "detect_partials"))
    graph.add_node("exceptions_and_audit", finish)
    graph.add_edge(START, "snapshot")
    graph.add_edge("snapshot", "direct")
    graph.add_conditional_edges("direct", lambda state:
        "corporate" if state["options"].verify_relationships else "value")
    graph.add_edge("corporate", "value")
    graph.add_edge("value", "outstanding")
    graph.add_edge("outstanding", "partial")
    graph.add_edge("partial", "exceptions_and_audit")
    graph.add_edge("exceptions_and_audit", END)
    return graph.compile()


agent_graph = build_graph()


async def run_autonomous_agent(user_id: int, company_id: int | None = None, **settings):
    if not user_id:
        raise ValueError("A user scope is required")
    options = RunReconciliationRequest(**settings)
    async with AsyncSessionLocal.begin() as db:
        output = await agent_graph.ainvoke(
            {"db": db, "uid": user_id, "company": company_id, "options": options}
        )
        return output["result"]
