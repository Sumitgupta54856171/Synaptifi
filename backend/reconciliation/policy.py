"""Shared fee policy for individual receipts, splits and remaining balances."""
import re
from decimal import Decimal

from .book import cents
from .shortfall_evaluator import parse_special_instruction_overrides


def fee_limit(book, i):
    inv = book.invoices[i]
    options = book.options
    pct, cap = parse_special_instruction_overrides(inv.vendor_name, options.special_instructions)
    pct = pct if pct is not None else options.expected_fee_pct
    cap = cap if cap is not None else options.max_fee_amount
    if options.expected_fee_pct == 0 or options.max_fee_amount == 0:
        return False
    pct = min(Decimal(str(pct if pct is not None else 5)), Decimal(25))
    return max(0, min(cents(cap if cap is not None else 100), int(cents(inv.amount) * pct / 100)))


def allows_fee(book, i, payments, difference):
    if difference > fee_limit(book, i):
        return False
    if i in book.existing:
        # A small remaining balance is not itself proof of a fee.
        return any(re.search(r"\b(fees?|commission|bank charges?|surcharge)\b",
                             book.payments[p].description, re.I) for p in payments)
    return True
