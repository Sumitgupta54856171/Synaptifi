"""AutoCFO Partial Payment Reconciliation Engine.

Detects, audits, and manages partial payment matching between invoices and bank ledger deposits.
Allows human review approval/rejection, calculates remaining balances, updates audit trails,
and integrates with Reminders, Alerts, and vendor email notifications.
"""

from collections import defaultdict
import json
import logging
import re
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

from sqlalchemy import and_, func, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from models import BankLedger, Invoice, InvoiceStatus, Reminder, User
from email_service import is_gmail_configured, send_real_gmail
from ai_entity_resolver import clean_party_name, extract_party_from_description

logger = logging.getLogger("autocfo.partial_reconciler")

# Corporate tokens to strip during normalization
IGNORED_VENDOR_TOKENS = {
    "inc",
    "incorporated",
    "corp",
    "corporation",
    "llc",
    "ltd",
    "limited",
    "gmbh",
    "co",
    "company",
    "technologies",
    "technology",
    "tech",
    "services",
    "solutions",
    "payments",
    "global",
    "software",
    "group",
    "the",
    "and",
}


def normalize_vendor_name(vendor_name: str) -> str:
    """Normalize vendor name by lowercasing, stripping punctuation, and removing corporate suffixes."""
    if not vendor_name:
        return ""
    clean = re.sub(r"[^\w\s]", " ", vendor_name.lower())
    tokens = [t for t in clean.split() if len(t) >= 2 and t not in IGNORED_VENDOR_TOKENS]
    return " ".join(tokens)


def extract_vendor_tokens(vendor_name: str) -> List[str]:
    """Extract significant search tokens from vendor name."""
    clean = re.sub(r"[^\w\s]", " ", vendor_name.lower())
    return [t for t in clean.split() if len(t) >= 2 and t not in IGNORED_VENDOR_TOKENS]


def compute_acronym(tokens: List[str]) -> str:
    """Generate acronym from vendor tokens, e.g. ['google', 'cloud'] -> 'gc'."""
    if len(tokens) >= 2:
        return "".join(t[0] for t in tokens)
    return ""


def extract_invoice_reference(text: str) -> Optional[str]:
    """Extract invoice reference from text, memo, or notes (e.g. INV-2026-0083, INV-001, #123)."""
    if not text:
        return None
    match = re.search(r"\b(inv(?:oice)?[\s\-_#]*[a-z0-9\-_]+)\b", text, re.IGNORECASE)
    if match:
        clean_ref = re.sub(r"[\s\-_#]+", "-", match.group(1).upper())
        return clean_ref
    match_hash = re.search(r"#(\d{3,})", text)
    if match_hash:
        return f"INV-{match_hash.group(1)}"
    return None


def is_transaction_relevant(
    ledger: BankLedger,
    vendor_tokens: List[str],
    vendor_acronym: str,
    normalized_vendor: str,
    invoice_ref: Optional[str] = None,
) -> Tuple[bool, int, str]:
    """Determine if a bank ledger memo relates to the vendor and invoice reference.
    
    Returns (is_relevant, match_strength, match_reason).
    """
    desc = ledger.description.lower()
    ref_id = (ledger.reference_id or "").lower()
    combined_text = f"{desc} {ref_id}"

    # 1. Invoice Reference match (highest strength)
    if invoice_ref and invoice_ref.lower() in combined_text:
        return True, 100, f"Matched invoice reference '{invoice_ref}'"

    # 2. Normalized vendor name exact substring match
    if normalized_vendor and len(normalized_vendor) >= 3 and normalized_vendor in combined_text:
        return True, 90, f"Matched vendor name '{normalized_vendor}'"

    # 3. Individual significant tokens match
    matched_tokens = [t for t in vendor_tokens if t in combined_text]
    if len(matched_tokens) >= 1 and (len(vendor_tokens) == 1 or len(matched_tokens) >= 2):
        return True, 80, f"Matched vendor keywords: {', '.join(matched_tokens)}"

    # 4. Vendor acronym match if 3+ chars
    if vendor_acronym and len(vendor_acronym) >= 3 and re.search(rf"\b{re.escape(vendor_acronym)}\b", desc):
        return True, 70, f"Matched vendor acronym '{vendor_acronym}'"

    return False, 0, "No vendor correlation"


async def get_invoice_already_paid(invoice: Invoice, db: AsyncSession) -> Tuple[float, List[int]]:
    """Calculate the total amount already paid/matched towards an invoice from linked bank ledger records."""
    matched_ids: List[int] = []

    # 1. Check matched_ledger_ids string (JSON list or comma-separated)
    if invoice.matched_ledger_ids:
        try:
            parsed = json.loads(invoice.matched_ledger_ids)
            if isinstance(parsed, list):
                matched_ids.extend([int(x) for x in parsed if str(x).isdigit()])
            elif isinstance(parsed, dict) and "combinations" in parsed:
                combos = parsed.get("combinations", [])
                if combos and isinstance(combos[0], list):
                    matched_ids.extend([int(x) for x in combos[0] if str(x).isdigit()])
        except Exception:
            for part in invoice.matched_ledger_ids.split(","):
                part = part.strip()
                if part.isdigit():
                    matched_ids.append(int(part))

    # 2. Check single matched_ledger_id
    if invoice.matched_ledger_id and invoice.matched_ledger_id not in matched_ids:
        matched_ids.append(invoice.matched_ledger_id)

    if not matched_ids:
        return 0.0, []

    res = await db.execute(
        select(BankLedger.id, BankLedger.received_amount)
        .where(
            BankLedger.id.in_(matched_ids),
            or_(
                BankLedger.matched_invoice_id == invoice.id,
                BankLedger.matched_invoice_id.is_(None),
            ),
        )
    )
    valid_rows = res.all()
    valid_ids = [r[0] for r in valid_rows]
    total_paid = float(sum(float(r[1]) for r in valid_rows))
    return round(total_paid, 2), valid_ids


async def scan_partial_matches(
    db: AsyncSession,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Scan invoices and unmatched bank ledger transactions to detect partial payment candidates."""
    # Build tenancy scoping condition
    if company_id:
        invoice_scope = or_(
            Invoice.company_id == company_id,
            and_(Invoice.company_id.is_(None), or_(Invoice.user_id == user_id, Invoice.user_id.is_(None)) if user_id is not None else true()),
        )
        ledger_scope = or_(
            BankLedger.company_id == company_id,
            and_(BankLedger.company_id.is_(None), or_(BankLedger.user_id == user_id, BankLedger.user_id.is_(None)) if user_id is not None else true()),
        )
    elif user_id is not None and user_id != 1:
        invoice_scope = or_(Invoice.user_id == user_id, Invoice.user_id.is_(None))
        ledger_scope = or_(BankLedger.user_id == user_id, BankLedger.user_id.is_(None))
    else:
        invoice_scope = true()
        ledger_scope = true()

    # Fetch active unpaid invoices (pending, human review, or partial payment)
    inv_res = await db.execute(
        select(Invoice)
        .where(
            invoice_scope,
            Invoice.status.in_([
                InvoiceStatus.PENDING.value,
                InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
                InvoiceStatus.PARTIAL_PAYMENT.value,
            ]),
        )
        .order_by(Invoice.due_date.asc(), Invoice.id.desc())
    )
    invoices = inv_res.scalars().all()

    # Fetch all unmatched ledger entries
    ledger_res = await db.execute(
        select(BankLedger)
        .where(
            ledger_scope,
            BankLedger.is_matched == False,
            BankLedger.matched_invoice_id.is_(None),
        )
        .order_by(BankLedger.transaction_date.desc(), BankLedger.id.desc())
        .limit(3000)
    )
    unmatched_ledgers = ledger_res.scalars().all()

    candidates: List[Dict[str, Any]] = []
    active_partial_invoices: List[Dict[str, Any]] = []
    used_ledger_ids: Set[int] = set()

    from split_agent import _load_vendor_association_history
    vendor_history_aliases = await _load_vendor_association_history(db, user_id)
    party_to_vendors: Dict[str, Set[str]] = defaultdict(set)
    for v_upper, aliases in vendor_history_aliases.items():
        for p_upper in aliases:
            party_to_vendors[p_upper].add(v_upper)
            p_c = clean_party_name(p_upper)
            if p_c:
                party_to_vendors[p_c].add(v_upper)

    for inv in invoices:
        already_paid, linked_ids = await get_invoice_already_paid(inv, db)
        remaining_balance = round(float(inv.amount) - already_paid, 2)
        is_phase5 = bool(inv.matched_ledger_ids and "combinations" in (inv.matched_ledger_ids or ""))

        # Track invoices that already have partial payments active, flagged, or Phase 5 combinations
        if already_paid > 0 or inv.status == InvoiceStatus.PARTIAL_PAYMENT.value or is_phase5:
            active_partial_invoices.append({
                "invoice_id": inv.id,
                "invoice_number": inv.invoice_number or f"INV-{inv.id:04d}",
                "vendor_name": inv.vendor_name,
                "total_amount": float(inv.amount),
                "already_paid": already_paid,
                "remaining_balance": remaining_balance,
                "due_date": str(inv.due_date),
                "status": inv.status,
                "matched_ledger_ids": linked_ids,
                "resolution_notes": inv.resolution_notes or "",
            })

        if remaining_balance <= 0.01:
            continue

        vendor_name = inv.vendor_name.strip()
        normalized_vendor = normalize_vendor_name(vendor_name)
        vendor_tokens = extract_vendor_tokens(vendor_name)
        vendor_acronym = compute_acronym(vendor_tokens)
        inv_ref = inv.invoice_number or f"INV-{inv.id:04d}"

        # 1. Extract all candidate bank ledger IDs from AI reconciliation notes, matched_ledger_ids, or explicit text
        explicit_ledger_ids: List[int] = []
        full_text = f"{inv.reasoning or ''} {inv.resolution_notes or ''}"

        # Check for rejection remarks like "[Partial Match Rejected on ... for TXN #7875"
        rejected_lids: Set[int] = set()
        for rm in re.findall(r"Partial Match Rejected.*?#(?:TXN-)?(\d+)", full_text, re.IGNORECASE):
            rejected_lids.add(int(rm))

        if inv.matched_ledger_ids:
            try:
                parsed_ids = json.loads(inv.matched_ledger_ids)
                if isinstance(parsed_ids, list):
                    for pid in parsed_ids:
                        if str(pid).isdigit():
                            explicit_ledger_ids.append(int(pid))
                elif isinstance(parsed_ids, dict) and "combinations" in parsed_ids:
                    combos = parsed_ids.get("combinations", [])
                    for combo in combos:
                        if isinstance(combo, list):
                            for pid in combo:
                                if str(pid).isdigit() and int(pid) not in explicit_ledger_ids:
                                    explicit_ledger_ids.append(int(pid))
            except Exception:
                pass

        if inv.matched_ledger_id and inv.matched_ledger_id not in explicit_ledger_ids:
            explicit_ledger_ids.append(inv.matched_ledger_id)

        # Also extract all "#(\d+)" or "Ledger #(\d+)" from reasoning/notes
        inv_num_digits = set(re.findall(r"\d+", inv_ref))
        for m in re.findall(r"(?:Ledger\s*#?|TXN-|transaction\s*#?|#)(\d+)", full_text, re.IGNORECASE):
            lid = int(m)
            if lid != inv.id and str(lid) not in inv_num_digits and 100 <= lid <= 999999:
                if lid not in explicit_ledger_ids:
                    explicit_ledger_ids.append(lid)

        # Filter out rejected IDs
        explicit_ledger_ids = [lid for lid in explicit_ledger_ids if lid not in rejected_lids]

        found_explicit = False
        for expl_lid in explicit_ledger_ids:
            if expl_lid in used_ledger_ids or expl_lid in linked_ids:
                continue
            expl_ledger = next((l for l in unmatched_ledgers if l.id == expl_lid), None)
            if not expl_ledger:
                expl_res = await db.execute(
                    select(BankLedger).where(
                        BankLedger.id == expl_lid,
                        BankLedger.is_matched == False,
                        BankLedger.matched_invoice_id.is_(None),
                    )
                )
                expl_ledger = expl_res.scalar_one_or_none()

            # Must be strictly unmatched
            if expl_ledger and not expl_ledger.is_matched and expl_ledger.matched_invoice_id is None:
                ledger_amt = round(float(expl_ledger.received_amount), 2)
                new_total_paid = round(already_paid + ledger_amt, 2)
                new_remaining = max(0.0, round(float(inv.amount) - new_total_paid, 2))
                is_completion = new_remaining <= 0.01
                coverage_pct = round((ledger_amt / float(inv.amount)) * 100, 1) if float(inv.amount) > 0 else 0.0
                total_coverage_pct = round((new_total_paid / float(inv.amount)) * 100, 1) if float(inv.amount) > 0 else 0.0

                candidates.append({
                    "candidate_id": f"PM-{inv.id}-{expl_ledger.id}",
                    "invoice_id": inv.id,
                    "invoice_number": inv_ref,
                    "vendor_name": inv.vendor_name,
                    "vendor_email": inv.vendor_email,
                    "total_invoice_amount": float(inv.amount),
                    "due_date": str(inv.due_date),
                    "invoice_status": inv.status,
                    "already_paid": already_paid,
                    "current_remaining_balance": remaining_balance,
                    "ledger_id": expl_ledger.id,
                    "ledger_reference": expl_ledger.reference_id or f"TXN-{expl_ledger.id:04d}",
                    "ledger_amount": ledger_amt,
                    "ledger_date": str(expl_ledger.transaction_date),
                    "ledger_description": expl_ledger.description,
                    "proposed_total_paid": new_total_paid,
                    "proposed_remaining_balance": new_remaining,
                    "coverage_pct": coverage_pct,
                    "total_coverage_pct": total_coverage_pct,
                    "is_completion": is_completion,
                    "confidence": 98,
                    "match_reason": f"AI Detected Partial Deposit: {expl_ledger.description or ''} (${ledger_amt:,.2f})",
                })
                used_ledger_ids.add(expl_ledger.id)
                found_explicit = True

        if found_explicit:
            continue

        # 2. Evaluate unmatched bank transactions against this invoice
        for ledger in unmatched_ledgers:
            if ledger.id in used_ledger_ids or ledger.id in rejected_lids:
                continue

            # Strict Pattern Isolation: If transaction party is bound to specific vendor(s), only allow those vendors
            l_party = extract_party_from_description(ledger.description or "")
            if l_party:
                l_p_upper = l_party.upper().strip()
                l_p_clean = clean_party_name(l_party)
                bound_vendors = party_to_vendors.get(l_p_upper, set()) | party_to_vendors.get(l_p_clean, set())
                if bound_vendors and inv.vendor_name.upper().strip() not in bound_vendors:
                    # Blocked: this transaction belongs exclusively to other vendor(s) (e.g. GitHub / Adobe)
                    continue

            ledger_amt = round(float(ledger.received_amount), 2)
            # Must be a partial payment (less than remaining balance) or exact completion payment
            if ledger_amt > remaining_balance + 0.05:
                continue

            is_rel, strength, reason = is_transaction_relevant(
                ledger, vendor_tokens, vendor_acronym, normalized_vendor, inv_ref
            )
            if not is_rel:
                continue

            new_total_paid = round(already_paid + ledger_amt, 2)
            new_remaining = max(0.0, round(float(inv.amount) - new_total_paid, 2))
            is_completion = new_remaining <= 0.01
            coverage_pct = round((ledger_amt / float(inv.amount)) * 100, 1) if float(inv.amount) > 0 else 0.0
            total_coverage_pct = round((new_total_paid / float(inv.amount)) * 100, 1) if float(inv.amount) > 0 else 0.0

            confidence = strength
            if is_completion:
                confidence = min(99, strength + 5)

            candidates.append({
                "candidate_id": f"PM-{inv.id}-{ledger.id}",
                "invoice_id": inv.id,
                "invoice_number": inv_ref,
                "vendor_name": inv.vendor_name,
                "vendor_email": inv.vendor_email,
                "total_invoice_amount": float(inv.amount),
                "due_date": str(inv.due_date),
                "invoice_status": inv.status,
                "already_paid": already_paid,
                "current_remaining_balance": remaining_balance,
                "ledger_id": ledger.id,
                "ledger_reference": ledger.reference_id or f"TXN-{ledger.id:04d}",
                "ledger_amount": ledger_amt,
                "ledger_date": str(ledger.transaction_date),
                "ledger_description": ledger.description,
                "proposed_total_paid": new_total_paid,
                "proposed_remaining_balance": new_remaining,
                "coverage_pct": coverage_pct,
                "total_coverage_pct": total_coverage_pct,
                "is_completion": is_completion,
                "confidence": confidence,
                "match_reason": reason,
            })
            used_ledger_ids.add(ledger.id)

    # Sort candidates by confidence descending, then by coverage descending
    candidates.sort(key=lambda c: (c["confidence"], c["coverage_pct"]), reverse=True)

    return {
        "status": "success",
        "candidates_count": len(candidates),
        "candidates": candidates,
        "active_partial_invoices_count": len(active_partial_invoices),
        "active_partial_invoices": active_partial_invoices,
    }


async def accept_partial_match(
    db: AsyncSession,
    invoice_id: int,
    ledger_id: int,
    user_email: str,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
    custom_notes: Optional[str] = None,
    send_email: bool = True,
) -> Dict[str, Any]:
    """Accept a partial payment match: link bank ledger transaction, compute remaining balance,
    create Reminder & Alert, and notify vendor/user of remainder due."""
    # 1. Fetch Invoice
    inv_res = await db.execute(select(Invoice).where(Invoice.id == invoice_id))
    invoice = inv_res.scalar_one_or_none()
    if not invoice:
        fb_res = await db.execute(
            select(Invoice).where(
                or_(
                    Invoice.id == invoice_id,
                    Invoice.invoice_number == f"INV-{invoice_id}",
                    Invoice.invoice_number == f"SPLIT-INV-{invoice_id}",
                    Invoice.invoice_number == str(invoice_id),
                    Invoice.invoice_number.ilike(f"%{invoice_id}%"),
                )
            )
        )
        invoice = fb_res.scalar_one_or_none()
    if not invoice:
        raise ValueError(f"Invoice #{invoice_id} not found.")

    if invoice.status == InvoiceStatus.PAID.value:
        raise ValueError(f"Invoice #{invoice.id} ({invoice.invoice_number or invoice.id}) is already marked as PAID.")

    # 2. Fetch Bank Ledger Entry
    led_res = await db.execute(select(BankLedger).where(BankLedger.id == ledger_id))
    ledger = led_res.scalar_one_or_none()
    if not ledger:
        raise ValueError(f"Bank transaction #{ledger_id} not found.")

    if ledger.is_matched or ledger.matched_invoice_id is not None:
        raise ValueError(f"Bank transaction #{ledger_id} is already matched to Invoice #{ledger.matched_invoice_id}.")

    # Strict Pattern Isolation: Verify transaction is not bound exclusively to another vendor
    from split_agent import _load_vendor_association_history
    vendor_history_aliases = await _load_vendor_association_history(db, user_id)
    l_party = extract_party_from_description(ledger.description or "")
    if l_party:
        l_p_upper = l_party.upper().strip()
        l_p_clean = clean_party_name(l_party)
        bound_vendors = {
            v for v, aliases in vendor_history_aliases.items()
            if l_p_upper in aliases or l_p_clean in aliases
        }
        if bound_vendors and invoice.vendor_name.upper().strip() not in bound_vendors:
            raise ValueError(
                f"Pattern isolation error: Transaction #{ledger.id} ('{l_party}') is bound exclusively to {', '.join(bound_vendors)}. "
                f"It cannot be matched to invoice for '{invoice.vendor_name}'."
            )

    # 3. Mark Bank Ledger as Matched
    ledger.is_matched = True
    ledger.matched_invoice_id = invoice.id

    # 4. Calculate existing paid and new remaining balance
    already_paid, existing_ids = await get_invoice_already_paid(invoice, db)
    new_ledger_amt = round(float(ledger.received_amount), 2)
    new_total_paid = round(already_paid + new_ledger_amt, 2)
    new_remaining = max(0.0, round(float(invoice.amount) - new_total_paid, 2))
    is_fully_paid = new_remaining <= 0.01

    # Update invoice linked ledger IDs list
    all_linked_ids = list(set(existing_ids + [ledger.id]))
    invoice.matched_ledger_ids = json.dumps(all_linked_ids)
    if not invoice.matched_ledger_id:
        invoice.matched_ledger_id = ledger.id

    # 5. Update Invoice Status and Audit Notes
    today_str = date.today().isoformat()
    note_prefix = f"Partial payment of ${new_ledger_amt:.2f} accepted on {today_str} via {ledger.reference_id or f'TXN-{ledger.id}'}."
    
    if is_fully_paid:
        invoice.status = InvoiceStatus.PAID.value
        status_msg = f"Fully reconciled! Total payments received: ${new_total_paid:.2f} across transactions {all_linked_ids}."
        invoice.resolution_notes = f"{note_prefix} {status_msg} {custom_notes or ''}".strip()
        invoice.reasoning = f"Settled via partial payment tranches: ${new_total_paid:.2f} total."
    else:
        invoice.status = InvoiceStatus.PARTIAL_PAYMENT.value
        status_msg = f"Paid: ${new_total_paid:.2f} / ${float(invoice.amount):.2f}. Outstanding remainder: ${new_remaining:.2f}."
        invoice.resolution_notes = f"{note_prefix} {status_msg} {custom_notes or ''}".strip()
        invoice.reasoning = f"Partial match accepted. Remainder of ${new_remaining:.2f} pending from {invoice.vendor_name}."

    # 6. Automatic Reminder Creation / Resolution
    reminder_created = None
    if not is_fully_paid:
        # Create active reminder for the remaining balance
        reminder_title = f"Remaining Balance Due: ${new_remaining:.2f} for {invoice.vendor_name} (Invoice #{invoice.invoice_number or invoice.id})"
        reminder_notes = (
            f"Partial payment of ${new_ledger_amt:.2f} received on {today_str}. "
            f"Total Paid: ${new_total_paid:.2f} of ${float(invoice.amount):.2f}. "
            f"Remaining balance due: ${new_remaining:.2f}."
        )
        reminder_uid = None
        cand_uid = user_id or invoice.user_id
        if cand_uid:
            u_res = await db.execute(select(User).where(User.id == cand_uid))
            if u_res.scalar_one_or_none():
                reminder_uid = cand_uid

        new_reminder = Reminder(
            user_email=user_email,
            title=reminder_title,
            category="payment_due",
            vendor_name=invoice.vendor_name,
            invoice_id=invoice.id,
            amount=new_remaining,
            remind_date=str(invoice.due_date),
            frequency="once",
            status="active",
            notes=reminder_notes,
            user_id=reminder_uid,
            company_id=company_id,
        )
        db.add(new_reminder)
        reminder_created = {
            "title": reminder_title,
            "remind_date": str(invoice.due_date),
            "amount": new_remaining,
            "status": "active",
        }
    else:
        # Mark all pending reminders for this invoice as completed
        rem_res = await db.execute(
            select(Reminder).where(Reminder.invoice_id == invoice.id, Reminder.status == "active")
        )
        for rem in rem_res.scalars().all():
            rem.status = "completed"
            rem.notes = f"{rem.notes or ''} [Resolved: Invoice fully paid on {today_str}]".strip()

    # 7. Draft / Send Remainder Email Notice
    email_status = "simulated"
    email_recipient = invoice.vendor_email or user_email
    email_subject = f"Statement of Account: Partial Payment Acknowledged for Invoice #{invoice.invoice_number or invoice.id}"
    email_body = (
        f"Dear {invoice.vendor_name} Accounts Receivable,\n\n"
        f"We have acknowledged and recorded a payment of ${new_ledger_amt:.2f} on {today_str} "
        f"for Invoice #{invoice.invoice_number or invoice.id}.\n\n"
        f"• Original Invoiced Amount: ${float(invoice.amount):.2f}\n"
        f"• Total Paid to Date: ${new_total_paid:.2f}\n"
        f"• Outstanding Remaining Balance: ${new_remaining:.2f}\n"
        f"• Due Date: {invoice.due_date}\n\n"
        + (f"Note: {custom_notes}\n\n" if custom_notes else "")
        + (
            f"Please ensure the remaining balance of ${new_remaining:.2f} is remitted by {invoice.due_date}.\n\n"
            if not is_fully_paid
            else "This invoice is now fully settled. Thank you for your partnership.\n\n"
        )
        + "Sincerely,\nAutonomous Office of the CFO"
    )

    if send_email and is_gmail_configured() and invoice.vendor_email:
        try:
            send_real_gmail(
                to_email=invoice.vendor_email,
                subject=email_subject,
                body=email_body,
            )
            email_status = "sent"
        except Exception as e:
            logger.warning("Failed to send partial payment email via Gmail: %s", e)
            email_status = "failed_sent_simulated"

    invoice.draft_email_content = email_body
    await db.commit()
    await db.refresh(invoice)
    await db.refresh(ledger)

    logger.info(
        "Partial match accepted for Invoice #%d with Ledger #%d: paid $%.2f, remaining $%.2f, status=%s",
        invoice.id, ledger.id, new_total_paid, new_remaining, invoice.status
    )

    return {
        "status": "success",
        "message": f"Partial match applied! ${new_ledger_amt:.2f} credited to Invoice #{invoice.invoice_number or invoice.id}.",
        "invoice_id": invoice.id,
        "invoice_status": invoice.status,
        "is_fully_paid": is_fully_paid,
        "already_paid": new_total_paid,
        "remaining_balance": new_remaining,
        "reminder": reminder_created,
        "email_notice": {
            "status": email_status,
            "recipient": email_recipient,
            "subject": email_subject,
            "body": email_body,
        },
    }


async def reject_partial_match(
    db: AsyncSession,
    invoice_id: int,
    ledger_id: int,
    reason: Optional[str] = None,
) -> Dict[str, Any]:
    """Reject a partial payment match candidate."""
    inv_res = await db.execute(select(Invoice).where(Invoice.id == invoice_id))
    invoice = inv_res.scalar_one_or_none()

    led_res = await db.execute(select(BankLedger).where(BankLedger.id == ledger_id))
    ledger = led_res.scalar_one_or_none()

    if not invoice or not ledger:
        raise ValueError("Invoice or Bank Ledger entry not found.")

    today_str = date.today().isoformat()
    reject_note = f"[Partial Match Rejected on {today_str} for TXN #{ledger.id} (${ledger.received_amount:.2f}): {reason or 'Reviewer rejected correlation'}]"

    invoice.resolution_notes = f"{invoice.resolution_notes or ''} {reject_note}".strip()
    await db.commit()

    return {
        "status": "rejected",
        "message": f"Partial candidate #{ledger.id} rejected for Invoice #{invoice.invoice_number or invoice.id}.",
        "invoice_id": invoice.id,
        "ledger_id": ledger.id,
    }


async def get_partial_matching_stats(
    db: AsyncSession,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Aggregate high-level KPI metrics for partial payment tracking."""
    if company_id:
        invoice_scope = or_(
            Invoice.company_id == company_id,
            and_(Invoice.company_id.is_(None), or_(Invoice.user_id == user_id, Invoice.user_id.is_(None)) if user_id is not None else true()),
        )
    elif user_id is not None:
        invoice_scope = or_(Invoice.user_id == user_id, Invoice.user_id.is_(None))
    else:
        invoice_scope = true()

    # All active invoices with partial payments, pending, or in review
    res = await db.execute(
        select(Invoice)
        .where(
            invoice_scope,
            Invoice.status.in_([
                InvoiceStatus.PENDING.value,
                InvoiceStatus.EXCEPTION_HUMAN_REVIEW.value,
                InvoiceStatus.PARTIAL_PAYMENT.value,
            ]),
        )
    )
    invoices = res.scalars().all()

    partial_invoices_count = 0
    total_partially_paid = 0.0
    total_remaining_balance = 0.0
    total_partial_invoice_amount = 0.0

    for inv in invoices:
        paid, _ = await get_invoice_already_paid(inv, db)
        if paid > 0 or inv.status == InvoiceStatus.PARTIAL_PAYMENT.value:
            partial_invoices_count += 1
            rem = max(0.0, float(inv.amount) - paid)
            total_partially_paid += paid
            total_remaining_balance += rem
            total_partial_invoice_amount += float(inv.amount)

    return {
        "partial_invoices_count": partial_invoices_count,
        "total_partially_paid": round(total_partially_paid, 2),
        "total_remaining_balance": round(total_remaining_balance, 2),
        "total_partial_invoice_amount": round(total_partial_invoice_amount, 2),
    }


async def approve_partial_complete(
    invoice_id: int,
    db: AsyncSession,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
    notes: Optional[str] = None,
) -> Dict[str, Any]:
    """Manually approve an invoice in partial payment status as fully complete / settled."""
    inv_res = await db.execute(select(Invoice).where(Invoice.id == invoice_id))
    invoice = inv_res.scalar_one_or_none()
    if not invoice:
        fb_res = await db.execute(
            select(Invoice).where(
                or_(
                    Invoice.id == invoice_id,
                    Invoice.invoice_number == f"INV-{invoice_id}",
                    Invoice.invoice_number == f"SPLIT-INV-{invoice_id}",
                    Invoice.invoice_number == str(invoice_id),
                    Invoice.invoice_number.ilike(f"%{invoice_id}%"),
                )
            )
        )
        invoice = fb_res.scalar_one_or_none()
    if not invoice:
        raise ValueError(f"Invoice #{invoice_id} not found.")

    already_paid, linked_ids = await get_invoice_already_paid(invoice, db)

    # ANTI-DUPLICATE CHECK: Verify no linked ledger transaction is already consumed by another invoice
    if linked_ids:
        conflict_res = await db.execute(
            select(BankLedger).where(
                BankLedger.id.in_(linked_ids),
                BankLedger.is_matched == True,
                BankLedger.matched_invoice_id.is_not(None),
                BankLedger.matched_invoice_id != invoice.id,
            )
        )
        conflicts = list(conflict_res.scalars().all())
        if conflicts:
            conflict_descs = [f"#{c.id} (matched to Invoice #{c.matched_invoice_id})" for c in conflicts]
            conflict_ids = {c.id for c in conflicts}
            # Remove conflicted IDs from invoice
            linked_ids = [lid for lid in linked_ids if lid not in conflict_ids]
            invoice.matched_ledger_ids = json.dumps(linked_ids)
            already_paid, _ = await get_invoice_already_paid(invoice, db)
            remaining_balance = round(float(invoice.amount) - already_paid, 2)
            raise ValueError(
                f"Transaction reuse error: Transaction(s) {', '.join(conflict_descs)} are already reconciled to another invoice. "
                f"They were unlinked from this invoice. Remaining balance is ${remaining_balance:.2f}."
            )

    remaining_balance = round(float(invoice.amount) - already_paid, 2)
    today_str = date.today().isoformat()

    invoice.status = InvoiceStatus.PAID.value
    invoice.reconciliation_date = date.today()

    # Atomically lock and mark all linked ledger entries as matched to this invoice
    if linked_ids:
        l_res = await db.execute(select(BankLedger).where(BankLedger.id.in_(linked_ids)))
        for led in l_res.scalars().all():
            led.is_matched = True
            led.matched_invoice_id = invoice.id

    shortfall_text = f" (Shortfall / variance of ${remaining_balance:.2f} written off / absorbed)" if remaining_balance > 0 else ""
    cfo_note = f"Partial payment approved as complete settlement by CFO on {today_str}. Total paid to date: ${already_paid:.2f}{shortfall_text}."
    if notes:
        cfo_note += f" Notes: {notes}"

    invoice.resolution_notes = f"{(invoice.resolution_notes or '').strip()} {cfo_note}".strip()
    invoice.reasoning = f"Manually approved as fully settled by CFO on {today_str}."

    # Complete any pending reminders for this invoice
    rem_res = await db.execute(
        select(Reminder).where(
            Reminder.invoice_id == invoice.id,
            Reminder.status != "completed",
        )
    )
    for rem in rem_res.scalars().all():
        rem.status = "completed"

    await db.commit()
    await db.refresh(invoice)

    return {
        "status": "success",
        "invoice_id": invoice.id,
        "invoice_number": invoice.invoice_number or f"INV-{invoice.id:04d}",
        "vendor_name": invoice.vendor_name,
        "status_label": invoice.status,
        "already_paid": already_paid,
        "remaining_balance": remaining_balance,
        "message": f"Invoice #{invoice.invoice_number or invoice.id} ({invoice.vendor_name}) marked as complete payment.",
    }


async def auto_approve_qualified_partials(
    db: AsyncSession,
    user: User,
    company_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Scan and automatically mark active partial invoices as PAID if they meet configured shortfall limits."""
    user_pct = user.partial_auto_accept_pct
    user_amt = user.partial_auto_accept_amount

    if user_pct is None and user_amt is None:
        return {
            "status": "skipped",
            "message": "No custom shortfall limit configured. Please set a percent or amount limit first.",
            "auto_approved_count": 0,
            "approved_invoices": [],
        }

    # Fetch active partial invoices
    scan_result = await scan_partial_matches(db=db, user_id=user.id, company_id=company_id)
    active_invoices = scan_result.get("active_partial_invoices", [])

    auto_approved = []
    limit_desc = f"{user_pct}%" if user_pct is not None else f"${user_amt:.2f}"

    for act in active_invoices:
        inv_id = act["invoice_id"]
        total_amt = float(act["total_amount"])
        already_paid = float(act["already_paid"])
        rem_balance = float(act["remaining_balance"])

        is_qualified = False

        # If already 0.00 or negative (overpaid/exact), always qualify
        if rem_balance <= 0.01:
            is_qualified = True
        elif user_amt is not None and user_amt > 0:
            if rem_balance <= user_amt:
                is_qualified = True
        elif user_pct is not None and user_pct > 0 and total_amt > 0:
            shortfall_pct = (rem_balance / total_amt) * 100.0
            if shortfall_pct <= user_pct:
                is_qualified = True

        if is_qualified:
            try:
                await approve_partial_complete(
                    db=db,
                    invoice_id=inv_id,
                    user_id=user.id,
                    company_id=company_id,
                    notes=f"Auto-approved under CFO shortfall limit of {limit_desc}",
                )
                auto_approved.append({
                    "invoice_id": inv_id,
                    "invoice_number": act.get("invoice_number", f"INV-{inv_id:04d}"),
                    "vendor_name": act.get("vendor_name", ""),
                    "total_amount": total_amt,
                    "already_paid": already_paid,
                    "remaining_balance": rem_balance,
                })
            except Exception as e:
                logger.warning("Could not auto-approve invoice #%s: %s", inv_id, e)

    if auto_approved:
        await db.commit()

    return {
        "status": "success",
        "message": f"Successfully auto-approved {len(auto_approved)} partial invoice(s) as complete payment under {limit_desc} threshold.",
        "auto_approved_count": len(auto_approved),
        "approved_invoices": auto_approved,
    }
