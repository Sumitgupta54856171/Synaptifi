"""Give existing balances a claim on matching receipts before earlier phases run."""
from .book import Match
from .matching import best, commit_unique


def protect_balances(book):
    claims = set()
    for i in book.remaining() & book.existing:
        claims.update(p for p in book.candidates(i) if book.amounts[p] <= book.balance[i])
    book.protected = claims
    book.reserved.update(claims)


def complete_balances(book):
    book.reserved.difference_update(book.protected)
    proposals = []
    for i in sorted(book.remaining() & book.existing):
        proposals.extend(best(book, i, "outstanding"))
    commit_unique(book, proposals)
    # If a payment could belong to another open invoice, keep it for review.
    add_installments(book, existing=True)


def add_installments(book, existing=False):
    proposals = []
    owners = {}
    for i in book.remaining():
        for p in book.candidates(i):
            if book.amounts[p] < book.balance[i] and len(book.refs[p]) <= 1:
                owners.setdefault(p, set()).add(i)
    for i in book.remaining():
        if (i in book.existing) != existing:
            continue
        parts = tuple(sorted(p for p in book.candidates(i) if owners.get(p) == {i}))
        if not parts or len(parts) > book.options.combination_limit:
            continue
        total = sum(book.amounts[p] for p in parts)
        if total < book.balance[i]:
            proposals.append(Match((i,), parts, "installment" if existing else "partial"))
    commit_unique(book, proposals)
