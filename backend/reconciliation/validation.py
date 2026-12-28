"""Financial invariants checked before AI review and again before settlement."""
from .book import Book
from .policy import allows_fee


def validate_proposals(book: Book) -> None:
    invoices, receipts = set(), set()
    limit = book.options.combination_limit
    for match in set(book.matches.values()):
        ids, payments = set(match.invoices), set(match.payments)
        if (not ids or not payments or len(ids) != len(match.invoices)
                or len(payments) != len(match.payments) or max(len(ids), len(payments)) > limit
                or any(book.matches.get(i) != match for i in ids)
                or ids & invoices or ids & book.review.keys()
                or payments & receipts or payments & book.reserved):
            raise ValueError("Conflicting or invalid payment group")
        if len(ids) > 1 and (not book.options.allow_many_to_one or len(payments) != 1 or match.fee):
            raise ValueError("Invalid combined invoice settlement")
        if match.phase == "value" and (not book.options.match_by_value or len(ids) != 1
                                       or len(payments) != 1 or match.fee):
            raise ValueError("Value matching requires a single exact payment")
        received = sum(book.amounts[p] for p in payments)
        due = sum(book.balance[i] for i in ids)
        if match.fee < 0 or (match.fee and not allows_fee(book, match.invoices[0], payments, match.fee)):
            raise ValueError("Invalid payment fee")
        if match.phase in ("partial", "installment"):
            if len(ids) != 1 or match.fee or not 0 < received < due:
                raise ValueError("Invalid partial payment")
        elif received <= 0 or received + match.fee != due:
            raise ValueError("Allocation totals do not balance")
        invoices.update(ids)
        receipts.update(payments)
    if invoices != book.matches.keys() or receipts != book.used:
        raise ValueError("Payment assignments do not agree with proposals")
