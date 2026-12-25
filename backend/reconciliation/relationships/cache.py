"""Cache only public identities and evidence. Reads never extend the four-day TTL."""
import asyncio
import logging
import os
import re
from datetime import datetime, timedelta, timezone

import httpx
from lxml.etree import ParserError
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from backend.db.database import AsyncSessionLocal
from backend.db.reconciliation import CorporateRelationship as Fact
from . import edgar, wikidata

logger = logging.getLogger(__name__)
TTL = timedelta(hours=96)


async def cached(db, vendors, now):
    await db.execute(delete(Fact).where(Fact.expires_at <= now).execution_options(synchronize_session="fetch"))
    rows = await db.scalars(select(Fact).where(Fact.subsidiary.in_(vendors), Fact.expires_at > now))
    return {(row.subsidiary, row.parent): row.source_url for row in rows}


async def remember(db, facts, now):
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
    contact = os.getenv("SEC_USER_AGENT")
    headers = {"User-Agent": contact or "SynaptiFi/1.0 (corporate relationship verification)"}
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
                except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError, ParserError):
                    logger.warning("Wikidata evidence unavailable")
            if not contact:
                return
            try:
                companies = await edgar.registrants(client)
                for parent in sorted(merchants & companies.keys()):
                    children = await edgar.subsidiaries(client, companies[parent])
                    for vendor in children.keys() & vendors - {parent}:
                        facts.setdefault((vendor, parent), children[vendor])
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError, ParserError):
                logger.warning("EDGAR evidence unavailable")
        try:
            await asyncio.wait_for(lookup(), timeout=12)
        except asyncio.TimeoutError:
            logger.warning("Corporate verification time budget reached")
    parents = {}
    for child, parent in facts:
        parents.setdefault(child, set()).add(parent)
    return {pair: source for pair, source in facts.items() if len(parents[pair[0]]) == 1}
