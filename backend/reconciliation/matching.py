"""Generate competing proposals before consuming money. Never pick an arbitrary tie."""
from collections import Counter
from itertools import combinations
from math import comb

from .book import Book, Match
from .identity import dated, explicit_conflict
from .policy import allows_fee, fee_limit
from .groups import candidate_groups, SearchLimit

MAX_SEARCH = 20_000


def subsets(pool, limit, minimum=1):
    for size in range(minimum, min(limit, len(pool)) + 1):
        yield from combinations(sorted(pool), size)


def too_large(pool, limit):
    return sum(comb(len(pool), n) for n in range(1, min(limit, len(pool)) + 1)) > MAX_SEARCH


def commit_unique(book, proposals):
    invoices = Counter(i for m in proposals for i in m.invoices)
    payments = Counter(p for m in proposals for p in m.payments)
    for match in proposals:
        if (any(invoices[i] > 1 for i in match.invoices)
                or any(payments[p] > 1 or p in book.reserved for p in match.payments)):
            book.hold(match.invoices, match.payments)
        elif not book.review.keys() & set(match.invoices):
            book.record(match)


def best(book: Book, i, phase, stage):
    target = book.balance[i]
    pool = {p for p in book.candidates(i) if book.amounts[p] <= target and len(book.refs[p]) <= 1}
    if not pool:
        return []
    if stage == "single":
        exact = pool & book.by_amount[target]
        preferred = {p for p in exact if i in book.refs[p]}
        return [Match((i,), (p,), phase) for p in preferred or exact]
    tolerance = fee_limit(book, i) if stage == "fee" else 0
    limit = book.options.combination_limit
    if (stage == "fee" and not tolerance) or (stage == "split" and limit < 2):
        return []
    winners = []
    score = None
    try:
        for group, difference in candidate_groups(pool, book.amounts, target, limit, tolerance):
            if stage == "split" and len(group) < 2:
                continue
            if stage == "fee" and (not difference or not allows_fee(book, i, group, difference)):
                continue
            # Financial closeness alone cannot disambiguate two eligible sets.
            rank = (-sum(i in book.refs[p] for p in group), len(group) > 1)
            if score is not None and rank > score:
                continue
            if score != rank:
                score, winners = rank, []
            winners.append(Match((i,), group, phase, difference))
    except SearchLimit:
        book.hold([i], pool, "Too many candidate combinations for safe automatic matching")
        return []
    return winners


def match_named(book, phase, existing=False):
    # Settle all exact proposals before a fee candidate can claim their receipts.
    for stage in ("single", "split", "fee"):
        proposals = []
        for i in sorted(book.remaining()):
            if (i in book.existing) == existing:
                proposals.extend(best(book, i, phase, stage))
        commit_unique(book, proposals)
        if stage == "split" and not existing and book.options.allow_many_to_one:
            match_combined_invoices(book, phase)


def match_combined_invoices(book, phase):
    """One deposit covers a unique exact group, supported by references or dates."""
    pools = {}
    for i in book.remaining() - book.existing:
        for p in book.candidates(i):
            if book.balance[i] < book.amounts[p]:
                pools.setdefault(p, set()).add(i)
    proposals = []
    for p, pool in pools.items():
        limit = book.options.combination_limit
        if too_large(pool, limit):
            book.hold(pool, [p], "Too many candidate invoice combinations")
            continue
        for group in subsets(pool, limit, 2):
            if sum(book.balance[i] for i in group) != book.amounts[p]:
                continue
            if book.refs[p] and book.refs[p] != set(group):
                continue
            if not book.refs[p] and not all(dated(book.invoices[i], book.payments[p]) for i in group):
                continue
            proposals.append(Match(group, (p,), phase + "_combined"))
    commit_unique(book, proposals)


def match_value(book):
    proposals = []
    for i in book.remaining() - book.existing:
        inv = book.invoices[i]
        pool = book.by_amount[book.balance[i]] - book.used - book.reserved
        for p in pool:
            row = book.payments[p]
            if explicit_conflict(inv, row) or (book.refs[p] and book.refs[p] != {i}):
                continue
            if i in book.refs[p] or dated(inv, row):
                proposals.append(Match((i,), (p,), "value"))
    commit_unique(book, proposals)
