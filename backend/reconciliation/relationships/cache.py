"""Cache only public identities and evidence. Reads never extend the four-day TTL."""
import asyncio
import logging
import os
import re
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from backend.db.database import AsyncSessionLocal
from backend.db.reconciliation import CorporateRelationship as Fact
from . import wikidata

logger = logging.getLogger(__name__)
TTL = timedelta(hours=96)


async def cached(db, vendors, now, cleanup_expired=True):
    if cleanup_expired:
        await db.execute(delete(Fact).where(Fact.expires_at <= now).execution_options(synchronize_session="fetch"))
    rows = await db.scalars(select(Fact).where(Fact.subsidiary.in_(vendors), Fact.expires_at > now))
    return {(row.subsidiary, row.parent): row.source_url for row in rows}


async def remember(db, facts, now):
    # A read-only snapshot ignores expired rows. Clear stale keys before reinserting
    # newly verified evidence, even when the periodic API cleanup hasn't run yet.
    await db.execute(delete(Fact).where(
        Fact.subsidiary.in_({v for v, _ in facts}), Fact.expires_at <= now
    ))
    for (vendor, parent), source in sorted(facts.items()):
        try:
            async with db.begin_nested():
                db.add(Fact(subsidiary=vendor, parent=parent, source_url=source,
                            verified_at=now, expires_at=now + TTL))
                await db.flush()
        except IntegrityError:
            # A concurrent run already verified this public pair.
            continue


async def cleanup():
    while True:
        try:
            async with AsyncSessionLocal.begin() as db:
                await db.execute(delete(Fact).where(Fact.expires_at <= datetime.now(timezone.utc)))
        except Exception:
            logger.exception("Could not clear expired corporate relationships")
        await asyncio.sleep(300)


async def discover(vendors, merchants):
    """Only send normalized public company names to Wikidata, never bank descriptions."""
    if not vendors or not merchants or os.getenv("TESTING", "").lower() in ("1", "true"):
        return {}
    headers = {"User-Agent": os.getenv("WIKIDATA_USER_AGENT") or "SynaptiFi/1.0 (corporate relationship verification)"}
    facts = {}
    async with httpx.AsyncClient(timeout=3, headers=headers) as client:
        async def lookup():
            for vendor in sorted(vendors):
                if not re.fullmatch(r"[a-z][a-z ]{1,119}", vendor):
                    continue
                try:
                    parents = await wikidata.parents(client, vendor)
                    for parent in parents.keys() & merchants - {vendor}:
                        facts[vendor, parent] = parents[parent]
                except httpx.HTTPStatusError as exc:
                    if exc.response.status_code in (401, 403, 429):
                        raise
                    logger.warning("Wikidata lookup returned HTTP %s", exc.response.status_code)
                except (ValueError, KeyError, TypeError, AttributeError):
                    logger.warning("Invalid Wikidata evidence")
        await asyncio.wait_for(lookup(), timeout=12)
    return facts
