"""Scoped, locked reconciliation snapshot and atomic allocation writes."""
import json
from collections import Counter
from datetime import date, datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import lazyload

from backend.db.models import BankLedger, Invoice, InvoiceStatus, Reminder
from backend.db.reconciliation import PaymentAllocation
from .book import Book, cents
from .reconciliation_auditor import extract_all_linked_ledger_ids
from .validation import validate_proposals
from .verdicts import REVIEW_REASONS


def scoped(model, uid, company):
    return (model.user_id == uid) & (model.company_id == company)


def free_payments(uid, company):
    return select(BankLedger).where(
        scoped(BankLedger, uid, company), BankLedger.is_matched.is_(False),
        BankLedger.matched_invoice_id.is_(None), BankLedger.received_amount > 0,
        ~select(PaymentAllocation).where(PaymentAllocation.ledger_id == BankLedger.id).exists(),
    ).options(lazyload("*"))


async def load(db, uid, company, options):
    legacy_partial = (Invoice.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW) & select(BankLedger).where(
        scoped(BankLedger, uid, company), BankLedger.id == Invoice.matched_ledger_id,
        BankLedger.is_matched.is_(True), BankLedger.matched_invoice_id == Invoice.id,
        BankLedger.received_amount > 0, BankLedger.received_amount < Invoice.amount,
    ).exists()
    retry = (Invoice.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW) & (
        Invoice.reasoning.in_(["Ambiguous payment attribution",
            "No matching bank ledger transaction found with sufficient evidence",
            "Too many candidate combinations for safe automatic matching",
            "Fireworks requested review of the payment evidence",
            *REVIEW_REASONS.values(),
            "AI evidence review unavailable; payment left unallocated"])
        & Invoice.matched_ledger_id.is_(None) & Invoice.matched_ledger_ids.is_(None)
    )
    query = select(Invoice).options(lazyload("*")).where(
        scoped(Invoice, uid, company),
        Invoice.status.in_([InvoiceStatus.PENDING, InvoiceStatus.PARTIAL_PAYMENT]) | legacy_partial | (retry & options.retry_exceptions),
    ).order_by(Invoice.id)
    if not options.preview:
        query = query.with_for_update()
    rows = list(await db.scalars(query))
    invoices = {inv.id: inv for inv in rows if not (
        inv.ai_reconciliation_scheduled and (inv.reconciliation_date or inv.due_date) > date.today()
    )}
    receipts = free_payments(uid, company).order_by(BankLedger.id)
    payments = await db.scalars(receipts if options.preview else receipts.with_for_update())
    available = {row.id: row for row in payments}
    previous = {}
    links = {i: extract_all_linked_ledger_ids(inv) for i, inv in invoices.items()}
    linked = {p for ids in links.values() for p in ids}
    if linked:
        history = await db.scalars(select(BankLedger).options(lazyload("*")).where(
            scoped(BankLedger, uid, company), BankLedger.id.in_(linked), BankLedger.is_matched.is_(True)))
        for row in history:
            i = row.matched_invoice_id
            if i in links and row.id in links[i]:
                previous.setdefault(i, {})[row.id] = cents(row.received_amount)
    book = Book(invoices, available, options, previous, upcoming=len(rows) - len(invoices))
    book.retried = sum(inv.status == InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value and i not in previous
                       for i, inv in invoices.items())
    for i in invoices:
        if set(links[i]) != previous.get(i, {}).keys() or book.balance[i] <= 0:
            book.hold([i], links[i], "Review prior payment links before reconciliation")
        elif i in previous:
            book.existing.add(i)
    return book


def apply_match(db, book, inv, match):
    i = inv.id
    combined = len(match.invoices) > 1
    allocations = {p: book.balance[i] if combined else book.amounts[p] for p in match.payments}
    outstanding = book.balance[i] - sum(allocations.values()) - match.fee
    if outstanding < 0:
        raise ValueError("Payment exceeds the outstanding amount")
    phase = match.phase.replace("_", " ").capitalize()
    note = f"{phase} • " + ", ".join(f"#{p} ${value/100:.2f}" for p, value in allocations.items())
    if i in book.checked:
        note += " • Fireworks reviewed"
    if any((book.vendors[i], book.merchants[p]) in book.aliases for p in allocations):
        note += " • AI verified name variant"
    if match.phase == "value":
        note += " • Invoice reference" if i in book.refs[match.payments[0]] else " • Date within three days"
    if match.fee:
        note += f" • Fee ${match.fee/100:.2f}"
    if outstanding:
        note += f" • Outstanding ${outstanding/100:.2f}"
    sources = {book.facts[book.vendors[i], book.merchants[p]] for p in allocations
               if (book.vendors[i], book.merchants[p]) in book.facts}
    if sources:
        note += " • " + ", ".join(sorted(sources))
    for p, amount in allocations.items():
        row = book.payments[p]
        row.is_matched = True
        row.matched_invoice_id = None if combined else i
        if book.options.preview:
            continue
        db.add(PaymentAllocation(ledger_id=p, invoice_id=i, amount_cents=amount,
                                 fee_cents=match.fee if p == match.payments[0] else 0,
                                 phase=match.phase, evidence=note, created_at=datetime.now(timezone.utc)))
    ids = [*book.previous.get(i, {}), *match.payments]
    inv.matched_ledger_id = ids[0]
    inv.matched_ledger_ids = json.dumps(ids)
    inv.status = InvoiceStatus.PARTIAL_PAYMENT.value if outstanding else InvoiceStatus.PAID.value
    return note


async def persist(db, book):
    details = []
    validate_proposals(book)
    if book.matches.keys() - book.checked:
        raise ValueError("Cannot settle a payment without a decision")
    for i, inv in book.invoices.items():
        match = book.matches.get(i)
        if match:
            note = apply_match(db, book, inv, match)
        elif i in book.existing:
            inv.status = InvoiceStatus.PARTIAL_PAYMENT.value
            note = book.review.get(i, "Waiting for remaining payment")
        else:
            inv.status = InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value
            note = book.review.get(i, "No matching bank ledger transaction found with sufficient evidence")
        if match or (i not in book.existing and inv.reasoning != note):
            inv.ai_reconciliation_scheduled = False
            inv.reasoning = note
            inv.resolution_notes = "\n".join(filter(None, [inv.resolution_notes, note]))
        details.append(dict(invoice_id=i, invoice_number=inv.invoice_number, vendor_name=inv.vendor_name,
                            amount=inv.amount, status=inv.status, notes=note,
                            matched_ledger_id=inv.matched_ledger_id, phase=match.phase if match else None))
    paid_ids = [i for i in book.matches if book.invoices[i].status == InvoiceStatus.PAID.value]
    if paid_ids and not book.options.preview:
        owner = book.invoices[paid_ids[0]]
        await db.execute(update(Reminder).where(
            scoped(Reminder, owner.user_id, owner.company_id), Reminder.invoice_id.in_(paid_ids),
            Reminder.category == "payment_due", Reminder.status.in_(["active", "snoozed"]),
        ).values(status="completed"))
    if not book.options.preview:
        await db.flush()
    counts = Counter(d["status"] for d in details)
    paid, exceptions = counts["paid"], counts["exception_human_review"]
    return dict(tool_calls=book.tool_calls, ai_requests=book.ai_calls, ai_responses=book.ai_responses,
                ai_reviewed=len(book.checked),
                ai_aliases=len(book.aliases), warnings=book.warnings, retried=book.retried,
                status="completed", message="Reconciliation completed", details=details,
                processed=len(details), total_processed=len(details), paid=paid, reconciled_paid_count=paid,
                exceptions=exceptions, flagged_exception_count=exceptions, partial_count=counts["partial_payment"],
                scheduled_count=book.upcoming, unallocated_count=len(book.payments) - len(book.used))
