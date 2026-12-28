"""Fireworks evaluates constrained choices. It cannot supply amounts or allocate a receipt."""
import asyncio
import json
import logging
from collections import defaultdict

from backend.ai import llm_provider
from .identity import dated, name
from .verdicts import FORMAT, REVIEW_REASONS, parse_verdicts

logger = logging.getLogger(__name__)
IDENTITY = """Choose pairs representing the SAME commercial brand. Regional legal names, known
product descriptors and abbreviations are allowed. Reject unrelated names, shared generic words,
parent/subsidiary links and uncertain pairs. Brand hints alone are insufficient."""
EVIDENCE = """Review each proposed payment group independently. Amounts are integer cents.
The engine already checked sums, fee limits, reference conflicts and uniqueness.
Approve a single payment or split when payer identity is consistent and total_received
plus fee equals total_due. For a split, each receipt covers only part of the invoice.
For a combined payment, one receipt covers the sum of several invoices.
A reference is optional for a consistent named payer. A confirmed name variant
or verified corporate relationship counts as identity evidence. For value-only matches require
a matching reference or close date and no clear conflict in named payers. A partial or installment
must be smaller than the outstanding balance. A fee is the allowed difference under the user's
limits. Reject questionable or inconsistent evidence. Never invent another transaction."""


class FireworksUnavailable(RuntimeError):
    """Safe to display in an API response or the worker's phase field."""


async def decisions(book, task, entries):
    """Send minimal features in bounded batches. An invalid or missing reply conveys no approval."""
    if not entries:
        return {}
    model = llm_provider.get_fireworks_llm(timeout=35, max_retries=0)
    if model is None:
        raise FireworksUnavailable("Fireworks unavailable. Check the API key. No payments saved.")
    gate = asyncio.Semaphore(3)
    result = {}

    async def batch(offset):
        part = entries[offset:offset + 25]
        data = [{"index": k, **row} for k, row in enumerate(part)]
        async with gate:
            book.ai_calls += 1
            try:
                response = await model.ainvoke(
                    [("system", task + FORMAT), ("human", json.dumps(data))],
                    response_format={"type": "json_object"})
                verdicts = parse_verdicts(response.content, len(part))
                book.ai_responses += 1
                result.update({offset + j: verdict for j, verdict in verdicts.items()})
            except Exception as exc:
                logger.warning("Fireworks reconciliation unavailable (%s)", type(exc).__name__)

    try:
        await asyncio.wait_for(asyncio.gather(*(batch(n) for n in range(0, len(entries), 25))), 100)
    except asyncio.TimeoutError:
        logger.warning("Fireworks review timed out")
    if len(result) != len(entries):
        raise FireworksUnavailable("Fireworks review incomplete. No payments saved. Please retry.")
    return result


def variant_pairs(book):
    """Require a distinctive shared name before asking the model about brand variants."""
    generic = {"the", "india", "cloud", "systems", "technologies", "payments", "services", "global",
               "business", "communications", "solutions", "security", "supply", "group", "company"}
    def tokens(label):
        return {word for word in label.split() if len(word) >= 4 and word not in generic}
    by_word = defaultdict(set)
    for label in set(book.merchants.values()):
        for word in tokens(label):
            by_word[word].add(label)
    vendors = set(book.vendors.values())
    for vendor in sorted(vendors):
        possible = {label for word in tokens(vendor) for label in by_word[word]}
        for label in sorted(possible - vendors):
            if (vendor, label) in book.facts:
                continue
            hints = {name(book.payments[p].ai_brand_extraction or "") for p in book.by_merchant[label]}
            yield vendor, label, sorted(h for h in hints if h and h in label)


async def resolve_variants(book):
    pairs = list(variant_pairs(book))
    answers = await decisions(book, IDENTITY, [
        dict(vendor=v, merchant=m, brand_hints=h) for v, m, h in pairs
    ])
    owners = defaultdict(set)
    for j, (vendor, label, _) in enumerate(pairs):
        if answers[j] == "approve":
            owners[label].add(vendor)
    book.aliases = {(next(iter(v)), m) for m, v in owners.items() if len(v) == 1}


def evidence(book, match):
    return dict(
        kind=match.phase, fee=match.fee,
        structure="split" if len(match.payments) > 1 else "combined" if len(match.invoices) > 1 else "single",
        total_due=sum(book.balance[i] for i in match.invoices),
        total_received=sum(book.amounts[p] for p in match.payments),
        invoices=[dict(vendor=book.vendors[i], outstanding=book.balance[i]) for i in match.invoices],
        payments=[dict(merchant=book.merchants[p], cents=book.amounts[p],
                       reference=bool(book.refs[p]), close_date=all(
                           dated(book.invoices[i], book.payments[p]) for i in match.invoices),
                       variant=any((book.vendors[i], book.merchants[p]) in book.aliases for i in match.invoices),
                       parent=any((book.vendors[i], book.merchants[p]) in book.facts for i in match.invoices))
                  for p in match.payments])


async def review_payments(book):
    proposals = list(dict.fromkeys(book.matches.values()))
    answers = await decisions(book, EVIDENCE, [evidence(book, m) for m in proposals])
    if not book.ai_calls and book.invoices:
        book.warnings.append("No eligible name variants or payment proposals to send to Fireworks.")
    for j, match in enumerate(proposals):
        book.checked.update(match.invoices)
        if answers[j] == "approve":
            continue
        for i in match.invoices:
            book.matches.pop(i)
        book.used.difference_update(match.payments)
        book.hold(match.invoices, match.payments, REVIEW_REASONS[answers[j]])
