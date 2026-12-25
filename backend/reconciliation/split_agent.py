"""Legacy split review filter. Automated combinations live in matching.py."""
import re

from backend.db.models import BankLedger, Invoice
from backend.reconciliation.multi_reconciler import (
    compute_acronym,
    extract_vendor_tokens,
    is_transaction_relevant,
    normalize_vendor_name,
)


def _is_ledger_strictly_for_invoice(ledger: BankLedger, inv: Invoice) -> bool:
    """Synchronous check matching invoice reference or tokens."""
    desc = ledger.description or ""
    desc_upper = desc.upper()
    inv_num_clean = (inv.invoice_number or "").strip().upper()
    v_norm = normalize_vendor_name(inv.vendor_name)
    v_tokens = extract_vendor_tokens(inv.vendor_name)
    v_acronym = compute_acronym(v_tokens)

    memo_refs = re.findall(r"(?:INV(?:OICE)?)[-_\s#]*(?:\d{4}[-_\s#]+)?\d{3,6}", desc_upper)
    if memo_refs and inv_num_clean:
        clean_inv_num = re.sub(r"[\s\-_#]+", "-", inv_num_clean)
        has_our_ref = any(clean_inv_num in re.sub(r"[\s\-_#]+", "-", r) or re.sub(r"[\s\-_#]+", "-", r) in clean_inv_num for r in memo_refs)
        if not has_our_ref:
            return False

    is_rel, strength, _ = is_transaction_relevant(
        ledger=ledger,
        vendor_tokens=v_tokens,
        vendor_acronym=v_acronym,
        normalized_vendor=v_norm,
        invoice_ref=inv_num_clean,
    )
    if is_rel:
        return True

    return False
