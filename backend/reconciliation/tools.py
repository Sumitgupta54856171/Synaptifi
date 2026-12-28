"""LangChain tools bound to one authenticated reconciliation run."""
from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from langchain_core.messages import ToolCall
from langchain_core.tools import BaseTool, tool
from pydantic import BaseModel, ConfigDict
from sqlalchemy.ext.asyncio import AsyncSession

from backend.api.schemas import RunReconciliationRequest
from .ai_review import resolve_variants, review_payments
from .book import Book
from .relationships import cache
from .storage import load
from .validation import validate_proposals


class SnapshotInput(BaseModel):
    # The caller cannot supply SQL, user IDs, company IDs or matching rules.
    model_config = ConfigDict(extra="forbid")


class DecisionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    stage: Literal["identity", "payments"]


def database_agent_tool(db: AsyncSession, uid: int, company: int | None,
                        options: RunReconciliationRequest) -> BaseTool:
    @tool("database_agent", args_schema=SnapshotInput, response_format="content_and_artifact")
    async def database_agent() -> tuple[str, Book]:
        """Read eligible invoices, free receipts, prior payments and verified ownership."""
        book = await load(db, uid, company, options)
        if options.verify_relationships:
            book.facts = await cache.cached(
                db, set(book.vendors.values()), datetime.now(timezone.utc), cleanup_expired=False
            )
        if options.preview:
            # The preview computes projected statuses on detached objects only.
            db.expunge_all()
        summary = f"{len(book.invoices)} invoices, {len(book.payments)} free receipts."
        return summary, book

    return database_agent


def decision_tool(book: Book) -> BaseTool:
    @tool("decision", args_schema=DecisionInput, response_format="content_and_artifact")
    async def decision(stage: Literal["identity", "payments"]) -> tuple[str, Book]:
        """Review merchant identities or validated payment proposals using Fireworks."""
        if stage == "identity":
            await resolve_variants(book)
            return f"{len(book.aliases)} name variants confirmed.", book
        validate_proposals(book)
        await review_payments(book)
        return f"{len(book.checked)} invoices reviewed, {len(book.matches)} approved.", book

    return decision


async def invoke(operation: BaseTool, **args) -> Book:
    """Only aggregate summaries are message content. ORM rows remain a local artifact."""
    # LangChain silently drops extra input for zero-argument tools. Validate it here too.
    payload = operation.get_input_schema().model_validate(args)
    call = ToolCall(name=operation.name, args=payload.model_dump(), id=str(uuid4()), type="tool_call")
    message = await operation.ainvoke(call)
    book = message.artifact
    book.tool_calls[operation.name] = book.tool_calls.get(operation.name, 0) + 1
    return book
