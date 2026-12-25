"""fraud_detection_service.py - AI Shield & Fraud Detection Engine for SynaptiFi CFO.

Implements B2B payment fraud detection:
1. Vendor Impersonation (Bank Account Hijack):
   Compares extracted bank account & routing numbers against verified vendors registry.
   Quarantines invoices immediately on mismatch.
2. Domain & Email Spoofing (Lookalike / Typosquatting Domains):
   Uses Levenshtein distance, homoglyph detection (I/l, 0/O, rn/m), and lookalike affix
   checks to flag spoofed emails (e.g. cloudfIare-support.com vs cloudflare.com).
3. Ghost Vendors (Fake Shell Companies):
   Validates Tax ID (GST/EIN/VAT) format, identifies residential PO Box addresses,
   and catches sub-$500 auto-approval circumvention micro-invoices.
4. Historical Spike & Velocity Anomalies:
   Executes PostgreSQL aggregate functions to calculate 6-month average ticket size
   and 7-day velocity. Flags invoices >200% of historical average or sudden velocity surges.
5. Clean Invoices Workflow:
   Generates downloadable RFC 4180 CSV containing ONLY verified correct invoices,
   and provides 1-click import into the Invoices ledger.
"""

import csv
from datetime import date, datetime, timedelta, timezone
import io
import json
import logging
import os
import re
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.models import FraudDetectionRecord, Invoice, InvoiceStatus, Vendor
from backend.api.schemas import (
    FraudCheckBatchResponse,
    FraudDetectionSignal,
    FraudDetectionSummary,
    FraudEvaluatedInvoice,
    VendorBase,
    VendorCreate,
    VendorResponse,
    VendorUpdate,
)

logger = logging.getLogger("autocfo.fraud_detection")

# ---------------------------------------------------------------------------
# Pre-seeded Default Trusted Enterprise Vendors
# ---------------------------------------------------------------------------
DEFAULT_TRUSTED_VENDORS = [
    {
        "name": "Cloudflare, Inc.",
        "normalized_name": "cloudflare",
        "official_domain": "cloudflare.com",
        "official_email": "billing@cloudflare.com",
        "bank_name": "Silicon Valley Bank / First Citizens",
        "bank_account_number": "1234567890",
        "bank_routing_number": "121000358",
        "tax_id": "27-0402128",
        "physical_address": "101 Townsend St, San Francisco, CA 94107",
        "is_po_box": False,
        "historical_avg_amount": 3200.0,
        "historical_invoice_count": 8,
        "is_trusted": True,
    },
    {
        "name": "Amazon Web Services, Inc.",
        "normalized_name": "amazon web services",
        "official_domain": "amazon.com",
        "official_email": "no-reply-aws@amazon.com",
        "bank_name": "JPMorgan Chase Bank, N.A.",
        "bank_account_number": "4490182736",
        "bank_routing_number": "021000021",
        "tax_id": "47-0849298",
        "physical_address": "410 Terry Avenue North, Seattle, WA 98109",
        "is_po_box": False,
        "historical_avg_amount": 4850.0,
        "historical_invoice_count": 12,
        "is_trusted": True,
    },
    {
        "name": "Google Cloud (Alphabet Inc.)",
        "normalized_name": "google cloud",
        "official_domain": "google.com",
        "official_email": "cloud-billing@google.com",
        "bank_name": "Wells Fargo Bank, N.A.",
        "bank_account_number": "7820193847",
        "bank_routing_number": "121000248",
        "tax_id": "61-1767919",
        "physical_address": "1600 Amphitheatre Parkway, Mountain View, CA 94043",
        "is_po_box": False,
        "historical_avg_amount": 2600.0,
        "historical_invoice_count": 6,
        "is_trusted": True,
    },
    {
        "name": "Microsoft Corporation",
        "normalized_name": "microsoft",
        "official_domain": "microsoft.com",
        "official_email": "billing@microsoft.com",
        "bank_name": "Citibank, N.A.",
        "bank_account_number": "5519283746",
        "bank_routing_number": "021000089",
        "tax_id": "91-1144442",
        "physical_address": "One Microsoft Way, Redmond, WA 98052",
        "is_po_box": False,
        "historical_avg_amount": 3900.0,
        "historical_invoice_count": 9,
        "is_trusted": True,
    },
    {
        "name": "Salesforce, Inc.",
        "normalized_name": "salesforce",
        "official_domain": "salesforce.com",
        "official_email": "billing@salesforce.com",
        "bank_name": "Bank of America, N.A.",
        "bank_account_number": "8829103948",
        "bank_routing_number": "121000358",
        "tax_id": "94-3320693",
        "physical_address": "415 Mission St 3rd Floor, San Francisco, CA 94105",
        "is_po_box": False,
        "historical_avg_amount": 5400.0,
        "historical_invoice_count": 4,
        "is_trusted": True,
    },
    {
        "name": "Datadog, Inc.",
        "normalized_name": "datadog",
        "official_domain": "datadoghq.com",
        "official_email": "billing@datadoghq.com",
        "bank_name": "Silicon Valley Bank",
        "bank_account_number": "6629104820",
        "bank_routing_number": "121000358",
        "tax_id": "27-2441951",
        "physical_address": "620 8th Avenue 45th Floor, New York, NY 10018",
        "is_po_box": False,
        "historical_avg_amount": 1850.0,
        "historical_invoice_count": 6,
        "is_trusted": True,
    },
    {
        "name": "Stripe, Inc.",
        "normalized_name": "stripe",
        "official_domain": "stripe.com",
        "official_email": "support@stripe.com",
        "bank_name": "Morgan Stanley Bank",
        "bank_account_number": "3391029384",
        "bank_routing_number": "021000021",
        "tax_id": "45-2887968",
        "physical_address": "354 Oyster Point Blvd, South San Francisco, CA 94080",
        "is_po_box": False,
        "historical_avg_amount": 1200.0,
        "historical_invoice_count": 5,
        "is_trusted": True,
    },
]


def normalize_vendor_key(name: str) -> str:
    """Normalize vendor name for fuzzy canonical comparison."""
    if not name:
        return ""
    cleaned = name.lower().strip()
    cleaned = re.sub(r"[,\.\-\(\)\'\"]", " ", cleaned)
    cleaned = re.sub(r"\b(inc|corp|corporation|llc|ltd|limited|co|company|technologies|services)\b", "", cleaned)
    return " ".join(cleaned.split())


# ---------------------------------------------------------------------------
# 1. Levenshtein Distance & Domain Spoofing Algorithm
# ---------------------------------------------------------------------------
def compute_levenshtein_distance(s1: str, s2: str) -> int:
    """Computes Levenshtein edit distance between two strings."""
    if len(s1) < len(s2):
        return compute_levenshtein_distance(s2, s1)
    if len(s2) == 0:
        return len(s1)

    previous_row = range(len(s2) + 1)
    for i, c1 in enumerate(s1):
        current_row = [i + 1]
        for j, c2 in enumerate(s2):
            insertions = previous_row[j + 1] + 1
            deletions = current_row[j] + 1
            substitutions = previous_row[j] + (c1 != c2)
            current_row.append(min(insertions, deletions, substitutions))
        previous_row = current_row

    return previous_row[-1]


def extract_domain_from_email(email_or_domain: Optional[str]) -> str:
    """Extracts clean domain name from email or URL string."""
    if not email_or_domain:
        return ""
    s = email_or_domain.strip().lower()
    if "@" in s:
        s = s.split("@")[-1].strip()
    if "://" in s:
        s = s.split("://")[-1].split("/")[0].strip()
    # Strip port or path
    s = s.split("/")[0].split(":")[0].strip()
    return s


def detect_domain_spoofing(
    incoming_email: Optional[str],
    registered_domain: Optional[str],
    vendor_name: str,
) -> Tuple[bool, str, Dict[str, Any]]:
    """Evaluates sender email domain against registered vendor domain using
    Levenshtein distance, homoglyph substitutions (I/l, 0/O, rn/m), and lookalike affixes.
    """
    if not incoming_email or not incoming_email.strip():
        # Missing sender email is a moderate warning signal
        return False, "No sender email provided on document.", {"status": "unspecified"}

    incoming_domain = extract_domain_from_email(incoming_email)
    if not incoming_domain:
        return False, "Could not parse domain from sender email.", {"status": "unspecified"}

    # Public free webmail domains masquerading as B2B vendors
    public_providers = {
        "gmail.com", "yahoo.com", "hotmail.com", "outlook.com",
        "protonmail.com", "zoho.com", "aol.com", "mail.com", "icloud.com",
    }
    if incoming_domain in public_providers:
        evidence = {
            "incoming_email": incoming_email,
            "incoming_domain": incoming_domain,
            "registered_domain": registered_domain or "corporate domain",
            "type": "public_email_provider",
        }
        return (
            True,
            f"Spoofed Sender: Invoice claims to be from corporate vendor '{vendor_name}', but sender email '{incoming_email}' originates from free public webmail provider ({incoming_domain}).",
            evidence,
        )

    if not registered_domain or not registered_domain.strip():
        # No known official domain registered
        return False, "Domain verification: Vendor has no registered domain baseline.", {"incoming_domain": incoming_domain}

    reg_domain = registered_domain.strip().lower()
    in_domain = incoming_domain.strip().lower()

    # Exact match or valid subdomain of registered domain (e.g. billing.cloudflare.com is valid for cloudflare.com)
    if in_domain == reg_domain or in_domain.endswith("." + reg_domain):
        return False, f"Sender domain '{in_domain}' matches registered domain '{reg_domain}'.", {
            "incoming_domain": in_domain,
            "registered_domain": reg_domain,
            "match": "exact_or_subdomain",
        }

    # Extract base names (e.g. 'cloudflare' from 'cloudflare.com')
    reg_root = reg_domain.split(".")[0]
    in_root = in_domain.split(".")[0]

    # Check 1: Homoglyph normalization (e.g., cloudfIare -> cloudflare, cl0udflare -> cloudflare)
    normalized_in_root = (
        in_root.replace("1", "l")
        .replace("i", "l")
        .replace("0", "o")
        .replace("rn", "m")
    )
    normalized_reg_root = (
        reg_root.replace("1", "l")
        .replace("i", "l")
        .replace("0", "o")
        .replace("rn", "m")
    )

    # Check 2: Levenshtein distance on roots
    dist_root = compute_levenshtein_distance(in_root, reg_root)
    dist_normalized = compute_levenshtein_distance(normalized_in_root, normalized_reg_root)

    # Check 3: Lookalike keywords attached (e.g., cloudflare-support.com, aws-billing-desk.com)
    suspicious_affixes = [
        "-support", "-billing", "-finance", "-pay", "-portal",
        "-invoices", "-desk", "-security", "-auth", "-verify",
    ]
    has_suspicious_affix = any(aff in in_root for aff in suspicious_affixes)
    contains_vendor_root = reg_root in in_root or normalized_reg_root in normalized_in_root

    is_spoofed = False
    spoof_reason = ""

    if (dist_root <= 2 and dist_root > 0) or (dist_normalized == 0 and dist_root > 0):
        is_spoofed = True
        spoof_reason = (
            f"Spoofed Sender (Typosquatting/Homoglyph): Incoming domain '{in_domain}' uses lookalike characters "
            f"(Levenshtein distance {dist_root}) mimicking registered domain '{reg_domain}'."
        )
    elif contains_vendor_root and has_suspicious_affix:
        is_spoofed = True
        spoof_reason = (
            f"Spoofed Sender (Lookalike Domain): Incoming domain '{in_domain}' includes vendor brand name "
            f"'{reg_root}' paired with deceptive service keyword mimicking official domain '{reg_domain}'."
        )
    elif dist_root <= 4 and len(reg_root) >= 5:
        is_spoofed = True
        spoof_reason = (
            f"Spoofed Sender: Domain '{in_domain}' is suspiciously close to registered domain '{reg_domain}' "
            f"(Levenshtein distance {dist_root})."
        )
    else:
        # Domain is completely different
        is_spoofed = True
        spoof_reason = (
            f"Spoofed Sender: Sender email domain '{in_domain}' does not match official registered domain '{reg_domain}' for '{vendor_name}'."
        )

    evidence = {
        "incoming_email": incoming_email,
        "incoming_domain": in_domain,
        "registered_domain": reg_domain,
        "levenshtein_distance": dist_root,
        "has_suspicious_affix": has_suspicious_affix,
        "is_spoofed": is_spoofed,
    }

    return is_spoofed, spoof_reason, evidence


# ---------------------------------------------------------------------------
# 2. Vendor Impersonation (Bank Account Hijack)
# ---------------------------------------------------------------------------
def check_vendor_impersonation(
    invoice_bank_acc: Optional[str],
    invoice_routing: Optional[str],
    registered_bank_acc: Optional[str],
    registered_routing: Optional[str],
    vendor_name: str,
) -> Tuple[bool, str, Dict[str, Any]]:
    """Compares invoice bank details with registered vendor details.
    Mismatches indicate an account takeover / payment hijacking scam.
    """
    clean_inv_acc = re.sub(r"[\s\-\.]", "", invoice_bank_acc or "").strip()
    clean_reg_acc = re.sub(r"[\s\-\.]", "", registered_bank_acc or "").strip()
    clean_inv_rout = re.sub(r"[\s\-\.]", "", invoice_routing or "").strip()
    clean_reg_rout = re.sub(r"[\s\-\.]", "", registered_routing or "").strip()

    evidence = {
        "invoice_bank_account": invoice_bank_acc or "Not Provided",
        "registered_bank_account": registered_bank_acc or "Not Registered",
        "invoice_routing_number": invoice_routing or "Not Provided",
        "registered_routing_number": registered_routing or "Not Registered",
    }

    # If the vendor has verified bank details on record
    if clean_reg_acc:
        if not clean_inv_acc:
            return (
                False,
                f"Invoice does not specify bank account details. Vendor has account #{clean_reg_acc} on file.",
                evidence,
            )

        # Account number mismatch -> CRITICAL QUARANTINE
        if clean_inv_acc != clean_reg_acc:
            evidence["mismatch_type"] = "bank_account_mismatch"
            return (
                True,
                f"CRITICAL: Vendor Impersonation (Bank Account Hijack)! Invoice redirects funds to Bank Account #{clean_inv_acc} (Routing: {clean_inv_rout or 'N/A'}), whereas legitimate vendor '{vendor_name}' is registered with Account #{clean_reg_acc} (Routing: {clean_reg_rout or 'N/A'}). High risk of payment diversion scam.",
                evidence,
            )

        # Routing mismatch with matching account
        if clean_reg_rout and clean_inv_rout and clean_inv_rout != clean_reg_rout:
            evidence["mismatch_type"] = "routing_number_mismatch"
            return (
                True,
                f"CRITICAL: Bank Routing Mismatch! Invoice specifies Routing #{clean_inv_rout} which contradicts vendor's registered routing #{clean_reg_rout}.",
                evidence,
            )

        return False, f"Bank account #{clean_inv_acc} matches verified vendor registration.", evidence

    # No registered bank details yet
    return False, "Vendor has no registered historical bank account on file yet.", evidence


# ---------------------------------------------------------------------------
# 3. Ghost Vendors (Fake Shell Companies)
# ---------------------------------------------------------------------------
def check_ghost_vendor(
    vendor_name: str,
    amount: float,
    tax_id: Optional[str],
    physical_address: Optional[str],
    is_registered_vendor: bool,
) -> Tuple[bool, str, Dict[str, Any]]:
    """Identifies fake shell companies by inspecting Tax ID (GST/EIN/VAT) validity,
    detecting residential PO Box addresses, and catching sub-$500 evasion amounts.
    """
    clean_tax = (tax_id or "").strip().upper()
    clean_addr = (physical_address or "").strip()

    # 1. Tax ID check
    is_tax_missing = not clean_tax or clean_tax in ("N/A", "NONE", "NULL", "PENDING", "000000000", "123456789")
    
    # Format checks: US EIN (XX-XXXXXXX), Indian GSTIN (15 chars), EU/UK VAT (8-14 alphanumeric)
    ein_valid = bool(re.match(r"^\d{2}-\d{7}$", clean_tax))
    gstin_valid = bool(re.match(r"^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$", clean_tax))
    vat_valid = bool(re.match(r"^[A-Z]{2}[A-Z0-9]{6,12}$", clean_tax))
    tax_format_valid = ein_valid or gstin_valid or vat_valid or (len(clean_tax) >= 8 and not re.match(r"^0+$", clean_tax))

    # 2. Address & PO Box check
    is_po_box = bool(re.search(r"\b(p\.?\s*o\.?\s*box|post\s+office\s+box|pmb|suite\s+pmb)\b", clean_addr, re.IGNORECASE))
    is_address_missing = not clean_addr or len(clean_addr) < 6

    # 3. Micro-amount shell evasion ($300 - $499 range often used to bypass approval limits)
    is_sub_approval_amount = 0.0 < amount <= 500.0

    evidence = {
        "tax_id": clean_tax or "Missing",
        "tax_id_valid": tax_format_valid and not is_tax_missing,
        "physical_address": clean_addr or "Missing",
        "is_po_box": is_po_box,
        "is_sub_approval_amount": is_sub_approval_amount,
        "amount": amount,
    }

    # If it's an already trusted vendor registered in DB, don't flag as ghost
    if is_registered_vendor:
        return False, "Vendor is established in the trusted vendor directory.", evidence

    reasons = []
    if is_tax_missing:
        reasons.append("Missing Tax ID (EIN/GSTIN/VAT)")
    elif not tax_format_valid:
        reasons.append(f"Invalid Tax ID format ('{clean_tax}')")

    if is_po_box:
        reasons.append(f"Residential PO Box address ('{clean_addr}') instead of registered commercial facility")
    elif is_address_missing:
        reasons.append("Missing physical corporate address")

    if (is_tax_missing or not tax_format_valid) and (is_po_box or is_address_missing):
        sub_notice = " Sub-$500 amount ($%.2f) matches classic auto-approval bypass technique." % amount if is_sub_approval_amount else ""
        return (
            True,
            f"Ghost Vendor / Shell Company Detected: {' and '.join(reasons)}.{sub_notice} Blocked from payment clearance.",
            evidence,
        )

    if is_po_box:
        return (
            True,
            f"Ghost Vendor Alert: Invoice lists a P.O. Box mailing address ('{clean_addr}') without verified corporate physical presence.",
            evidence,
        )

    return False, "Vendor has acceptable Tax ID and physical address details.", evidence


# ---------------------------------------------------------------------------
# 4. Historical Spike & Velocity Anomalies (PostgreSQL Aggregation)
# ---------------------------------------------------------------------------
async def check_historical_velocity_and_spikes(
    session: AsyncSession,
    vendor_name: str,
    amount: float,
    user_id: Optional[int],
    company_id: Optional[int],
    vendor_baseline: Optional[Vendor] = None,
) -> Tuple[bool, str, Dict[str, Any]]:
    """Calculates 6-month historical average ticket size and 7-day invoice velocity
    using PostgreSQL aggregate functions. Flags amounts >200% of average or volume spikes.
    """
    six_months_ago = datetime.now(timezone.utc).date() - timedelta(days=180)
    seven_days_ago = datetime.now(timezone.utc).date() - timedelta(days=7)

    # Aggregate 6-month historical stats
    filter_6m = [
        func.lower(Invoice.vendor_name) == vendor_name.lower().strip(),
        Invoice.invoice_date >= six_months_ago,
    ]
    if user_id:
        filter_6m.append(Invoice.user_id == user_id)
    if company_id:
        filter_6m.append(Invoice.company_id == company_id)

    stmt_6m = select(
        func.avg(Invoice.amount).label("avg_amt"),
        func.count(Invoice.id).label("count_6m"),
        func.max(Invoice.amount).label("max_amt"),
    ).where(and_(*filter_6m))

    res_6m = await session.execute(stmt_6m)
    row_6m = res_6m.first()

    db_avg = float(row_6m.avg_amt) if row_6m and row_6m.avg_amt is not None else 0.0
    db_count = int(row_6m.count_6m) if row_6m and row_6m.count_6m is not None else 0
    db_max = float(row_6m.max_amt) if row_6m and row_6m.max_amt is not None else 0.0

    # Fallback to vendor baseline if PostgreSQL invoices are sparse
    baseline_avg = vendor_baseline.historical_avg_amount if vendor_baseline and vendor_baseline.historical_avg_amount > 0 else db_avg
    historical_count = max(db_count, vendor_baseline.historical_invoice_count if vendor_baseline else 0)

    # 7-day velocity aggregate
    filter_7d = [
        func.lower(Invoice.vendor_name) == vendor_name.lower().strip(),
        Invoice.invoice_date >= seven_days_ago,
    ]
    if user_id:
        filter_7d.append(Invoice.user_id == user_id)
    if company_id:
        filter_7d.append(Invoice.company_id == company_id)

    stmt_7d = select(func.count(Invoice.id)).where(and_(*filter_7d))
    res_7d = await session.execute(stmt_7d)
    count_7d = res_7d.scalar() or 0

    evidence = {
        "invoice_amount": amount,
        "historical_avg_6m": round(baseline_avg, 2),
        "historical_count_6m": historical_count,
        "invoices_past_7_days": count_7d,
    }

    # Spike check: If we have historical data and amount is >200% of average (3x multiplier)
    if baseline_avg > 0 and historical_count >= 1:
        spike_ratio = amount / baseline_avg
        spike_percent = (spike_ratio - 1.0) * 100.0
        evidence["spike_ratio"] = round(spike_ratio, 2)
        evidence["spike_percent"] = round(spike_percent, 1)

        if spike_ratio >= 2.0:
            return (
                True,
                f"Historical Spike Anomaly: Invoice amount (${amount:,.2f}) is {spike_percent:.0f}% higher than the 6-month historical average (${baseline_avg:,.2f}) for '{vendor_name}'. Sent for CFO review.",
                evidence,
            )

    # Velocity anomaly check: >= 5 invoices in 7 days
    if count_7d >= 5:
        return (
            True,
            f"Volume & Velocity Anomaly: Vendor '{vendor_name}' submitted {count_7d} invoices within the past 7 days (unusually high frequency). Flagged for CFO review.",
            evidence,
        )

    return False, "Invoice amount and velocity are within normal historical boundaries.", evidence


# ---------------------------------------------------------------------------
# 5. Vendor Registry Management & Seeder
# ---------------------------------------------------------------------------
async def seed_default_vendors_if_needed(
    session: AsyncSession,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> None:
    """Pre-seeds trusted enterprise vendors so bank impersonation and domain spoofing
    checks immediately have ground-truth baselines.
    """
    stmt = select(func.count(Vendor.id))
    if user_id:
        stmt = stmt.where(or_(Vendor.user_id == user_id, Vendor.user_id == None))
    count = (await session.execute(stmt)).scalar() or 0

    if count == 0:
        logger.info("Seeding default trusted enterprise vendors into registry...")
        for v in DEFAULT_TRUSTED_VENDORS:
            new_v = Vendor(
                name=v["name"],
                normalized_name=v["normalized_name"],
                official_domain=v["official_domain"],
                official_email=v["official_email"],
                bank_name=v["bank_name"],
                bank_account_number=v["bank_account_number"],
                bank_routing_number=v["bank_routing_number"],
                tax_id=v["tax_id"],
                physical_address=v["physical_address"],
                is_po_box=v["is_po_box"],
                historical_avg_amount=v["historical_avg_amount"],
                historical_invoice_count=v["historical_invoice_count"],
                is_trusted=v["is_trusted"],
                user_id=user_id,
                company_id=company_id,
            )
            session.add(new_v)
        await session.commit()


async def find_vendor_in_registry(
    session: AsyncSession,
    vendor_name: str,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> Optional[Vendor]:
    """Finds vendor in registry by exact name, normalized name, or substring matching."""
    norm = normalize_vendor_key(vendor_name)
    if not norm:
        return None

    # 1. Exact normalized match
    stmt = select(Vendor).where(
        or_(
            func.lower(Vendor.name) == vendor_name.lower().strip(),
            Vendor.normalized_name == norm,
        )
    )
    if user_id:
        stmt = stmt.where(or_(Vendor.user_id == user_id, Vendor.user_id == None))
    res = await session.execute(stmt)
    v = res.scalars().first()
    if v:
        return v

    # 2. Fuzzy/Substring matching
    stmt_sub = select(Vendor).where(
        or_(
            Vendor.normalized_name.ilike(f"%{norm}%"),
            Vendor.name.ilike(f"%{norm}%"),
        )
    )
    if user_id:
        stmt_sub = stmt_sub.where(or_(Vendor.user_id == user_id, Vendor.user_id == None))
    res_sub = await session.execute(stmt_sub)
    return res_sub.scalars().first()


# ---------------------------------------------------------------------------
# 6. Core Multi-Check Fraud Evaluation Engine
# ---------------------------------------------------------------------------
async def evaluate_single_invoice(
    session: AsyncSession,
    raw_inv: Dict[str, Any],
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> FraudEvaluatedInvoice:
    """Executes all 4 fraud detection checks on a single invoice item."""
    vendor_name = (raw_inv.get("vendor_name") or "Unknown Vendor").strip()
    amount = float(raw_inv.get("amount") or 0.0)
    invoice_number = raw_inv.get("invoice_number")
    due_date = raw_inv.get("due_date") or date.today().isoformat()
    invoice_date = raw_inv.get("invoice_date") or due_date
    sender_email = raw_inv.get("sender_email") or raw_inv.get("vendor_email")
    bank_account = raw_inv.get("bank_account_number") or raw_inv.get("bank_account")
    bank_routing = raw_inv.get("bank_routing_number") or raw_inv.get("bank_routing")
    bank_name = raw_inv.get("bank_name")
    tax_id = raw_inv.get("tax_id")
    physical_address = raw_inv.get("physical_address")

    # Lookup registered vendor profile
    vendor_rec = await find_vendor_in_registry(session, vendor_name, user_id, company_id)

    signals: List[FraudDetectionSignal] = []
    risk_score = 0.0
    status = "clean"
    recommendations: List[str] = []
    primary_reasons: List[str] = []

    # -----------------------------------------------------------------------
    # Check 1: Vendor Impersonation (Bank Account Hijack)
    # -----------------------------------------------------------------------
    reg_bank_acc = vendor_rec.bank_account_number if vendor_rec else None
    reg_routing = vendor_rec.bank_routing_number if vendor_rec else None
    is_hijack, hijack_reason, hijack_ev = check_vendor_impersonation(
        invoice_bank_acc=bank_account,
        invoice_routing=bank_routing,
        registered_bank_acc=reg_bank_acc,
        registered_routing=reg_routing,
        vendor_name=vendor_name,
    )
    if is_hijack:
        signals.append(
            FraudDetectionSignal(
                signal_type="bank_account_hijack",
                name="Vendor Impersonation (Bank Account Hijack)",
                severity="CRITICAL",
                triggered=True,
                description=hijack_reason,
                evidence=hijack_ev,
            )
        )
        risk_score += 60.0
        status = "quarantined"
        primary_reasons.append("Bank account hijack mismatch detected")
        recommendations.append("Immediate Quarantine: Do not remit payment. Contact vendor through verified phone/callback to confirm account change.")

    # -----------------------------------------------------------------------
    # Check 2: Domain & Email Spoofing (Lookalike Domains)
    # -----------------------------------------------------------------------
    reg_domain = vendor_rec.official_domain if vendor_rec else None
    is_spoofed, spoof_reason, spoof_ev = detect_domain_spoofing(
        incoming_email=sender_email,
        registered_domain=reg_domain,
        vendor_name=vendor_name,
    )
    if is_spoofed:
        signals.append(
            FraudDetectionSignal(
                signal_type="domain_email_spoofing",
                name="Domain & Email Spoofing (Lookalike Domain)",
                severity="CRITICAL" if status == "quarantined" else "HIGH",
                triggered=True,
                description=spoof_reason,
                evidence=spoof_ev,
            )
        )
        risk_score += 35.0
        if status == "clean":
            status = "flagged_spoofed_sender"
        primary_reasons.append("Sender email domain spoofing detected")
        recommendations.append("Sender Verification: Sender domain contradicts verified vendor records. Inspect SPF/DKIM headers.")

    # -----------------------------------------------------------------------
    # Check 3: Ghost Vendors (Fake Shell Companies)
    # -----------------------------------------------------------------------
    is_ghost, ghost_reason, ghost_ev = check_ghost_vendor(
        vendor_name=vendor_name,
        amount=amount,
        tax_id=tax_id,
        physical_address=physical_address,
        is_registered_vendor=bool(vendor_rec and vendor_rec.is_trusted),
    )
    if is_ghost:
        signals.append(
            FraudDetectionSignal(
                signal_type="ghost_vendor_shell",
                name="Ghost Vendor (Fake Shell Company)",
                severity="HIGH",
                triggered=True,
                description=ghost_reason,
                evidence=ghost_ev,
            )
        )
        risk_score += 25.0
        if status == "clean":
            status = "flagged_ghost_vendor"
        primary_reasons.append("Missing/invalid Tax ID or residential PO Box shell address")
        recommendations.append("Vendor Due Diligence: Request W-9/GST certificate and verified street address before approving.")

    # -----------------------------------------------------------------------
    # Check 4: Historical Spike & Velocity Anomalies
    # -----------------------------------------------------------------------
    is_anomaly, anomaly_reason, anomaly_ev = await check_historical_velocity_and_spikes(
        session=session,
        vendor_name=vendor_name,
        amount=amount,
        user_id=user_id,
        company_id=company_id,
        vendor_baseline=vendor_rec,
    )
    if is_anomaly:
        signals.append(
            FraudDetectionSignal(
                signal_type="volume_anomaly",
                name="Historical Spike & Velocity Anomaly",
                severity="MEDIUM",
                triggered=True,
                description=anomaly_reason,
                evidence=anomaly_ev,
            )
        )
        risk_score += 15.0
        if status == "clean":
            status = "flagged_anomaly"
        primary_reasons.append("Significant amount spike or velocity surge vs 6-month baseline")
        recommendations.append("CFO Manual Review: Invoice amount deviates substantially from 6-month historical run rate.")

    # -----------------------------------------------------------------------
    # Final Classification & Risk Level
    # -----------------------------------------------------------------------
    risk_score = min(100.0, risk_score)
    is_clean = status in ("clean", "resolved_clean")

    if risk_score >= 60.0 or status == "quarantined":
        risk_level = "CRITICAL"
        status = "quarantined"
    elif risk_score >= 35.0:
        risk_level = "HIGH"
    elif risk_score >= 15.0:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    final_reason = (
        " | ".join(primary_reasons)
        if primary_reasons
        else "All fraud, bank account, domain, Tax ID, and historical velocity checks passed successfully."
    )
    if is_clean and not recommendations:
        recommendations.append("Verified Clean: Safe for payment schedule and reconciliation.")

    return FraudEvaluatedInvoice(
        invoice_number=invoice_number,
        vendor_name=vendor_name,
        amount=round(amount, 2),
        invoice_date=invoice_date,
        due_date=due_date,
        sender_email=sender_email,
        sender_domain=extract_domain_from_email(sender_email),
        registered_domain=reg_domain,
        bank_name=bank_name or (vendor_rec.bank_name if vendor_rec else None),
        bank_account_number=bank_account,
        registered_bank_account=reg_bank_acc,
        bank_routing_number=bank_routing,
        registered_routing_number=reg_routing,
        tax_id=tax_id,
        registered_tax_id=vendor_rec.tax_id if vendor_rec else None,
        physical_address=physical_address,
        status=status,
        risk_level=risk_level,
        risk_score=risk_score,
        is_clean=is_clean,
        signals=signals,
        reason=final_reason,
        recommendations=recommendations,
        created_at=datetime.now(timezone.utc).isoformat(),
    )


# ---------------------------------------------------------------------------
# 7. Batch Evaluation & DB Persistence
# ---------------------------------------------------------------------------
async def evaluate_and_persist_fraud_batch(
    session: AsyncSession,
    invoices: List[Dict[str, Any]],
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
    filename: Optional[str] = None,
) -> FraudCheckBatchResponse:
    """Evaluates a batch of invoices, persists them to fraud_detection_records,
    and returns comprehensive metrics.
    """
    await seed_default_vendors_if_needed(session, user_id, company_id)

    evaluated_items: List[FraudEvaluatedInvoice] = []
    clean_count = 0
    quarantined_count = 0
    flagged_count = 0
    bank_impersonation_count = 0
    domain_spoofing_count = 0
    ghost_vendor_count = 0
    volume_anomaly_count = 0
    clean_amount = 0.0
    quarantined_amount = 0.0

    db_records: List[FraudDetectionRecord] = []

    for inv in invoices:
        eval_res = await evaluate_single_invoice(session, inv, user_id, company_id)

        # Update counters
        if eval_res.is_clean:
            clean_count += 1
            clean_amount += eval_res.amount
        else:
            if eval_res.status == "quarantined":
                quarantined_count += 1
                quarantined_amount += eval_res.amount
            else:
                flagged_count += 1

        for sig in eval_res.signals:
            if sig.signal_type == "bank_account_hijack":
                bank_impersonation_count += 1
            elif sig.signal_type == "domain_email_spoofing":
                domain_spoofing_count += 1
            elif sig.signal_type == "ghost_vendor_shell":
                ghost_vendor_count += 1
            elif sig.signal_type == "volume_anomaly":
                volume_anomaly_count += 1

        # Parse date safely
        inv_d = None
        due_d = None
        if eval_res.invoice_date:
            try:
                inv_d = datetime.strptime(eval_res.invoice_date[:10], "%Y-%m-%d").date()
            except Exception:
                pass
        if eval_res.due_date:
            try:
                due_d = datetime.strptime(eval_res.due_date[:10], "%Y-%m-%d").date()
            except Exception:
                pass

        signals_json = json.dumps([s.model_dump() for s in eval_res.signals])

        new_rec = FraudDetectionRecord(
            invoice_number=eval_res.invoice_number,
            vendor_name=eval_res.vendor_name,
            amount=eval_res.amount,
            invoice_date=inv_d,
            due_date=due_d,
            sender_email=eval_res.sender_email,
            sender_domain=eval_res.sender_domain,
            bank_account_number=eval_res.bank_account_number,
            bank_routing_number=eval_res.bank_routing_number,
            tax_id=eval_res.tax_id,
            physical_address=eval_res.physical_address,
            status=eval_res.status,
            risk_level=eval_res.risk_level,
            risk_score=eval_res.risk_score,
            fraud_signals=signals_json,
            reason=eval_res.reason,
            remediation_notes="; ".join(eval_res.recommendations),
            user_id=user_id,
            company_id=company_id,
        )
        session.add(new_rec)
        db_records.append(new_rec)
        evaluated_items.append(eval_res)

    await session.commit()
    for i, rec in enumerate(db_records):
        await session.refresh(rec)
        evaluated_items[i].id = rec.id

    summary = FraudDetectionSummary(
        total_scanned=len(evaluated_items),
        clean_count=clean_count,
        quarantined_count=quarantined_count,
        flagged_count=flagged_count,
        bank_impersonation_count=bank_impersonation_count,
        domain_spoofing_count=domain_spoofing_count,
        ghost_vendor_count=ghost_vendor_count,
        volume_anomaly_count=volume_anomaly_count,
        clean_amount=round(clean_amount, 2),
        quarantined_amount=round(quarantined_amount, 2),
    )

    msg = (
        f"AI Fraud Engine analyzed {len(evaluated_items)} invoice(s). "
        f"Verified {clean_count} clean, quarantined {quarantined_count} high-risk, "
        f"and flagged {flagged_count} for CFO review."
    )

    return FraudCheckBatchResponse(
        success=True,
        filename=filename,
        message=msg,
        summary=summary,
        invoices=evaluated_items,
    )


# ---------------------------------------------------------------------------
# 8. Clean Invoices CSV Generator
# ---------------------------------------------------------------------------
async def generate_clean_invoices_csv(
    session: AsyncSession,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
) -> Tuple[str, str]:
    """Generates an RFC 4180 CSV containing ONLY clean / verified non-fraudulent invoices.
    Format is directly compatible with the Invoices page upload:
    Invoice Number, Vendor Name, Total Amount, Due Date, Description, Tax ID, Bank Account, Status
    """
    stmt = select(FraudDetectionRecord).where(
        FraudDetectionRecord.status.in_(["clean", "resolved_clean"])
    ).order_by(FraudDetectionRecord.id.desc())

    if user_id:
        stmt = stmt.where(FraudDetectionRecord.user_id == user_id)
    if company_id:
        stmt = stmt.where(FraudDetectionRecord.company_id == company_id)

    res = await session.execute(stmt)
    records = res.scalars().all()

    buffer = io.StringIO()
    # UTF-8 BOM so Excel decodes properly
    buffer.write("\ufeff")
    writer = csv.writer(buffer)

    # Standard Invoices Header Row
    writer.writerow([
        "Invoice Number",
        "Vendor Name",
        "Total Amount",
        "Due Date",
        "Description",
        "Tax ID",
        "Bank Account",
        "Routing Number",
        "Status",
    ])

    for r in records:
        inv_num = r.invoice_number or f"INV-CLEAN-{r.id:04d}"
        due_d = r.due_date.isoformat() if r.due_date else date.today().isoformat()
        writer.writerow([
            inv_num,
            r.vendor_name,
            f"{r.amount:.2f}",
            due_d,
            f"Verified clean via SynaptiFi AI Fraud Shield (Record #{r.id})",
            r.tax_id or "",
            r.bank_account_number or "",
            r.bank_routing_number or "",
            "verified_clean",
        ])

    filename = f"clean_verified_invoices_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.csv"
    return buffer.getvalue(), filename


# ---------------------------------------------------------------------------
# 9. 1-Click Import of Clean Invoices to Invoices Table
# ---------------------------------------------------------------------------
async def import_clean_invoices_to_db(
    session: AsyncSession,
    user_id: Optional[int] = None,
    company_id: Optional[int] = None,
    records_to_import: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[int, str]:
    """Directly pushes clean invoices into the standard invoices table."""
    items: List[Dict[str, Any]] = []

    if records_to_import:
        items = records_to_import
    else:
        stmt = select(FraudDetectionRecord).where(
            FraudDetectionRecord.status.in_(["clean", "resolved_clean"])
        )
        if user_id:
            stmt = stmt.where(FraudDetectionRecord.user_id == user_id)
        if company_id:
            stmt = stmt.where(FraudDetectionRecord.company_id == company_id)

        res = await session.execute(stmt)
        recs = res.scalars().all()
        for r in recs:
            items.append({
                "invoice_number": r.invoice_number or f"INV-{r.id:04d}",
                "vendor_name": r.vendor_name,
                "amount": r.amount,
                "due_date": r.due_date.isoformat() if r.due_date else date.today().isoformat(),
                "description": f"Imported clean invoice (Fraud Check #{r.id})",
            })

    imported_count = 0
    for item in items:
        vendor = item.get("vendor_name", "Unknown Vendor").strip()
        amt = float(item.get("amount") or 0.0)
        due_str = item.get("due_date") or date.today().isoformat()
        try:
            parsed_due = datetime.strptime(due_str[:10], "%Y-%m-%d").date()
        except Exception:
            parsed_due = date.today()

        inv_num = item.get("invoice_number")

        new_inv = Invoice(
            user_id=user_id or 1,
            company_id=company_id,
            invoice_number=inv_num,
            vendor_name=vendor,
            amount=round(amt, 2),
            due_date=parsed_due,
            status=InvoiceStatus.PENDING.value,
            reasoning=item.get("description", "Imported from verified clean fraud shield."),
            tax_applied=False,
        )
        session.add(new_inv)
        imported_count += 1

    await session.commit()
    return imported_count, f"Successfully imported {imported_count} clean invoice(s) directly into the Invoices ledger."
