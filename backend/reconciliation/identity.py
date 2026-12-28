"""Match whole merchant names and references, without treating AI aliases as proof."""
import re
import unicodedata


def name(value: str) -> str:
    text = unicodedata.normalize("NFKC", value).casefold()
    text = re.sub(r"[\W_]+", " ", text).strip()
    return re.sub(r"(?: (?:inc|corp|corporation|pvt|private|limited|ltd|llc|plc|gmbh|incorporated|llp|pty))+$", "", text)


def merchant(description: str) -> str:
    text = re.sub(r"^(?:UPI|IMPS|NEFT|RTGS)[- ]+(?:CR[- ])?[\w]+-", "", description, flags=re.I)
    text = re.sub(r"^CHQ[ -]+DEP-\w+-CLEARED-", "", text, flags=re.I)
    text = re.sub(r"-[\w.]+@[\w.]+.*$", "", text)
    text = re.split(r"\s*(?:\(|@|\||\b(?:invoice|inv|ref|txn|less|bank fee|fee)\b)", text, flags=re.I)[0]
    text = re.sub(r"^(?:(?:ach|dep|credit|cr|wire|transfer|part|partial|payment|pymt|from|via|deposit|received|bank)\b[\s:-]*)+", "", text, flags=re.I)
    text = text.split("[", 1)[0]
    return name(re.sub(r"\s+(?:bank fee|wire|payment|installment|apm|deposit|pymt|tranche|\d+)\b.*$", "", text, flags=re.I))


def references(invoice, ledger) -> bool:
    ref = (invoice.invoice_number or "").strip()
    if not ref:
        return False
    if ledger.reference_id and ref.casefold() == ledger.reference_id.casefold():
        return True
    return len(ref) >= 3 and bool(re.search(r"(?<!\w)" + re.escape(ref) + r"(?!\w)", ledger.description, re.I))


def dated(invoice, ledger) -> bool:
    return any(d and abs((d - ledger.transaction_date).days) <= 3
               for d in (invoice.due_date, invoice.invoice_date))


def explicit_conflict(invoice, ledger) -> bool:
    refs = re.findall(r"\binv(?:oice)?[\s:#_-]*[a-z]*\d[\w-]*", ledger.description, re.I)
    return bool(refs and invoice.invoice_number and not references(invoice, ledger))

def documented_abbreviation(invoice, ledger, shortfall):
    """Accept an abbreviated legal name only with an explicit corroborating wire deduction."""
    brand = re.sub(r" (?:Solutions|Services|Technologies)$", "", invoice.vendor_name, flags=re.I)
    initials = "".join(re.findall("[A-Z]", brand)).lower()
    if len(initials) < 2 or initials != merchant(ledger.description):
        return False
    fee = re.search(r"LESS\s+\$([0-9]+(?:\.[0-9]{1,2})?)\s+WIRE FEE\b", ledger.description, re.I)
    return (fee is not None and 0 < shortfall == round(float(fee[1]) * 100)
            and abs((invoice.due_date - ledger.transaction_date).days) <= 7)
