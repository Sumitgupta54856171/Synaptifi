"""In-memory run state. Amounts and allocations use integer minor units."""
from collections import defaultdict
from dataclasses import dataclass, field
from decimal import Decimal, ROUND_HALF_UP

from backend.api.schemas import RunReconciliationRequest
from backend.db.models import BankLedger, Invoice, InvoiceStatus
from .identity import dated, documented_abbreviation, explicit_conflict, merchant, name, references


def cents(amount):
    return int((Decimal(str(amount)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


@dataclass(frozen=True)
class Match:
    invoices: tuple[int, ...]
    payments: tuple[int, ...]
    phase: str
    fee: int = 0


@dataclass
class Book:
    invoices: dict[int, Invoice]
    payments: dict[int, BankLedger]
    options: RunReconciliationRequest
    previous: dict[int, dict[int, int]] = field(default_factory=dict)
    facts: dict[tuple[str, str], str] = field(default_factory=dict)
    matches: dict[int, Match] = field(default_factory=dict)
    review: dict[int, str] = field(default_factory=dict)
    used: set[int] = field(default_factory=set)
    reserved: set[int] = field(default_factory=set)
    upcoming: int = 0
    aliases: set[tuple[str, str]] = field(default_factory=set)
    checked: set[int] = field(default_factory=set)
    warnings: list[str] = field(default_factory=list)
    tool_calls: dict[str, int] = field(default_factory=dict)
    ai_calls: int = 0
    ai_responses: int = 0
    retried: int = 0

    def __post_init__(self):
        self.vendors = {i: name(inv.vendor_name) for i, inv in self.invoices.items()}
        self.merchants = {p: merchant(row.description) for p, row in self.payments.items()}
        self.amounts = {p: cents(row.received_amount) for p, row in self.payments.items()}
        self.balance = {i: cents(inv.amount) - sum(self.previous.get(i, {}).values())
                        for i, inv in self.invoices.items()}
        self.existing = {i for i, inv in self.invoices.items()
                         if inv.status == InvoiceStatus.PARTIAL_PAYMENT.value}
        self.by_merchant = defaultdict(set)
        self.by_amount = defaultdict(set)
        for p, label in self.merchants.items():
            self.by_merchant[label].add(p)
            self.by_amount[self.amounts[p]].add(p)
        self.wires = {p for p, row in self.payments.items() if "wire fee" in row.description.lower()}
        self.refs = defaultdict(set)
        for i, inv in self.invoices.items():
            if inv.invoice_number:
                for p, ledger in self.payments.items():
                    if references(inv, ledger):
                        self.refs[p].add(i)

    def remaining(self):
        return self.invoices.keys() - self.matches.keys() - self.review.keys()

    def available(self):
        return self.payments.keys() - self.used - self.reserved

    def candidates(self, i):
        vendor = self.vendors[i]
        if not vendor:
            return set()
        pool = self.by_merchant[vendor].copy()
        for child, alias in self.aliases:
            if child == vendor:
                pool.update(self.by_merchant[alias])
        pool.update(p for p in self.wires if documented_abbreviation(
            self.invoices[i], self.payments[p], self.balance[i] - self.amounts[p]))
        for child, parent in self.facts:
            if child == vendor:
                pool.update(p for p in self.by_merchant[parent]
                            if i in self.refs[p] or dated(self.invoices[i], self.payments[p]))
        return {p for p in pool - self.used - self.reserved
                if (not self.refs[p] or i in self.refs[p])
                and not explicit_conflict(self.invoices[i], self.payments[p])}

    def record(self, match):
        if self.used.intersection(match.payments) or self.matches.keys() & set(match.invoices):
            raise ValueError("Conflicting settlement")
        self.used.update(match.payments)
        for i in match.invoices:
            self.matches[i] = match

    def hold(self, invoices, payments, reason="Ambiguous payment attribution"):
        self.reserved.update(payments)
        for i in invoices:
            self.review[i] = reason
