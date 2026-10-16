"""AI Entity Resolver for AutoCFO.

Uses the active AI LLM (openai.gpt-6-luna / Vercel / Fireworks) to resolve
vendor names, subsidiaries, parent companies, Indian legal entity names,
and banking party descriptions dynamically WITHOUT hardcoded dictionaries.
"""

import asyncio
from collections import defaultdict
import json
import logging
import re
from typing import Dict, List, Optional, Set

from llm_provider import get_react_llm

logger = logging.getLogger("autocfo.ai_entity_resolver")


def clean_party_name(party: Optional[str]) -> str:
    """Normalize bank party or vendor pattern string:
    - Strips bracketed references like '[REF: BARB...]'
    - Strips 'REF: ...'
    - Normalizes multiple spaces and returns uppercase
    """
    if not party:
        return ""
    p = re.sub(r"\[.*?\]|\(.*?\)", " ", party)
    p = re.sub(r"\bREF:\s*\S+", " ", p, flags=re.IGNORECASE)
    p = re.sub(r"\s+", " ", p).strip().upper()
    return p


# Dynamic runtime cache: (invoice_vendor, bank_party) -> bool or vendor_mappings
_AI_VENDOR_MAPPING_CACHE: Dict[str, str] = {}
_AI_VERIFIED_PAIRS: Dict[str, bool] = {}
_AI_CORE_BRAND_CACHE: Dict[str, str] = {}
# Strict exclusive party-to-vendor reservation: bank_party_upper -> Set[vendor_name_upper]
_PARTY_TO_VENDOR_EXCLUSIVE: Dict[str, Set[str]] = defaultdict(set)


async def load_historical_vendor_associations(db, user_id: Optional[int] = None) -> None:
    """Load verified vendor-to-bank-party links (Sigma history) into memory.
    Enforces exclusive mapping across Phase 1, Phase 2, Phase 3, Phase 4, and Phase 5:
    e.g. 'MICROSOFT CORPORATION INDIA PVT LTD' is locked to 'GITHUB INC' (and 'ADOBE INC' if mapped).
    """
    try:
        from sqlalchemy import select, or_
        from models import VendorAssociationHistory
        q = select(VendorAssociationHistory.vendor_name, VendorAssociationHistory.bank_party_name)
        if user_id is not None and user_id != 0:
            q = q.where(or_(VendorAssociationHistory.user_id == user_id, VendorAssociationHistory.user_id.is_(None)))
        res = await db.execute(q)
        for v_name, b_party in res.all():
            if v_name and b_party:
                v_clean = v_name.strip().upper()
                p_raw = b_party.strip().upper()
                p_clean = clean_party_name(b_party)
                for p in {p_raw, p_clean}:
                    if p:
                        _AI_VENDOR_MAPPING_CACHE[v_clean] = p
                        _AI_VERIFIED_PAIRS[f"{v_clean}||{p}"] = True
                        _PARTY_TO_VENDOR_EXCLUSIVE[p].add(v_clean)
                logger.info("🔒 Loaded Exclusive Vendor Association: '%s' <-> '%s'", v_clean, p_clean or p_raw)
    except Exception as e:
        logger.warning("Could not load vendor associations into ai_entity_resolver: %s", e)


def extract_party_from_description(description: str) -> str:
    """Extract clean entity/counterparty name from bank memo/description.
    E.g.:
    - 'NEFT CR-UTIB0260606748014-ZOOM VIDEO COMMUNICATIONS INC' -> 'ZOOM VIDEO COMMUNICATIONS INC'
    - 'IMPS-237226866516-SALESFORCE INDIA PVT LTD' -> 'SALESFORCE INDIA PVT LTD'
    - 'UPI-414548713690-ATLASSIAN PTY LTD-atlassian@okicici' -> 'ATLASSIAN PTY LTD'
    - 'WIRE INSTALMENT 5/5: Office Supplies Co K5-5035' -> 'OFFICE SUPPLIES CO'
    """
    if not description:
        return ""
    
    desc = description.strip()
    
    # Handle "WIRE INSTALMENT X/Y: Vendor Name ..."
    wire_match = re.search(r"WIRE(?: INSTALMENT \d+/\d+| FEE TRF \d+/\d+)?:?\s*([^:\d]+?)(?:\s+[A-Z0-9]+-\d+|\s*$)", desc, re.IGNORECASE)
    if wire_match:
        party = wire_match.group(1).strip()
        if len(party) >= 2:
            return party.upper()

    parts = desc.split("-")
    if len(parts) >= 3:
        # Check if 3rd part is 'CLEARED' or status token followed by entity name
        if parts[2].strip().upper() == "CLEARED" and len(parts) >= 4:
            party = parts[3].strip()
        else:
            party = parts[2].strip()
        # Clean trailing email / UPI VPAs or references if present
        if "@" in party:
            party = party.split("@")[0].strip()
        return party.upper()
    elif len(parts) == 2:
        return parts[1].strip().upper()
    return desc.upper()


async def resolve_vendors_with_ai(
    invoice_vendors: List[str],
    bank_parties: List[str],
) -> Dict[str, str]:
    """Ask LLM to dynamically map invoice vendors to bank counterparty entities.
    Returns mapping: {invoice_vendor: matched_bank_party}
    """
    # Filter only vendors not yet in cache
    unresolved_vendors = [v for v in invoice_vendors if v not in _AI_VENDOR_MAPPING_CACHE]
    if not unresolved_vendors or not bank_parties:
        return {v: _AI_VENDOR_MAPPING_CACHE.get(v, "") for v in invoice_vendors}

    llm = get_react_llm()
    if llm is None:
        logger.warning("No LLM available for AI entity resolution")
        return {v: _AI_VENDOR_MAPPING_CACHE.get(v, "") for v in invoice_vendors}

    prompt = f"""You are an autonomous AI CFO entity resolver.
Given a list of invoice vendor names and bank transaction party names, map each invoice vendor to its corresponding bank party name.
Use your domain knowledge of corporate entities, subsidiaries, parent companies, Indian registered corporate names, and tech providers (e.g. AWS operates as Amazon Internet Services in India, Linode was acquired by Akamai, GitHub is owned by Microsoft, Slack is Salesforce/Slack Technologies, etc.).

Invoice Vendors:
{json.dumps(unresolved_vendors, indent=2)}

Bank Parties:
{json.dumps(bank_parties, indent=2)}

Return ONLY a valid JSON dictionary where each key is an Invoice Vendor and each value is the matched Bank Party (or null if no match). Do not include any explanations, greetings, or markdown code blocks, just raw JSON.
"""
    try:
        res = await llm.ainvoke(prompt)
        content = res.content.strip()
        if content.startswith("```"):
            content = re.sub(r"^```(?:json)?\n", "", content)
            content = re.sub(r"\n```$", "", content)
        
        mapping = json.loads(content)
        for v, party in mapping.items():
            if party:
                clean_v = str(v).strip()
                clean_p = str(party).strip()
                _AI_VENDOR_MAPPING_CACHE[clean_v] = clean_p
                _AI_VENDOR_MAPPING_CACHE[clean_v.upper()] = clean_p
                _AI_VERIFIED_PAIRS[f"{clean_v.upper()}||{clean_p.upper()}"] = True
                logger.info("🧠 AI Entity Resolution: '%s' -> '%s'", clean_v, clean_p)
    except Exception as e:
        logger.warning("AI vendor resolution call failed: %s", e)

    return {v: _AI_VENDOR_MAPPING_CACHE.get(v, "") for v in invoice_vendors}


async def is_description_for_vendor_ai(vendor_name: str, description: str, enforce_exclusive: bool = True) -> bool:
    """Check if bank description corresponds to the invoice vendor using AI entity resolution."""
    if not vendor_name or not description:
        return False
    
    party = extract_party_from_description(description)
    if not party:
        party = description.upper()

    v_upper = vendor_name.strip().upper()
    p_upper = party.strip().upper()
    cache_key = f"{v_upper}||{p_upper}"
    if enforce_exclusive and cache_key in _AI_VERIFIED_PAIRS:
        return _AI_VERIFIED_PAIRS[cache_key]

    # Check strict exclusive party-to-vendor reservation (Sigma history)
    p_clean = clean_party_name(party)
    if enforce_exclusive:
        owner_vendors = _PARTY_TO_VENDOR_EXCLUSIVE.get(p_upper) or _PARTY_TO_VENDOR_EXCLUSIVE.get(p_clean)
        if owner_vendors:
            if v_upper in owner_vendors:
                _AI_VERIFIED_PAIRS[cache_key] = True
                return True
            else:
                # Exclusively reserved for different vendor(s)! Block matching with this vendor!
                _AI_VERIFIED_PAIRS[cache_key] = False
                return False

    # Fast direct substring check first
    v_clean = re.sub(r"[^\w\s]", " ", vendor_name.lower())
    p_clean = re.sub(r"[^\w\s]", " ", party.lower())
    v_words = set(v_clean.split()) - {"inc", "ltd", "corp", "co", "llc", "the", "and"}
    p_words = set(p_clean.split()) - {"inc", "ltd", "corp", "co", "llc", "the", "and", "pvt"}
    if v_words and (v_words.issubset(p_words) or any(w in p_clean for w in v_words if len(w) >= 4)):
        _AI_VERIFIED_PAIRS[cache_key] = True
        return True

    # Check vendor mapping cache (case-insensitive)
    cached_party = _AI_VENDOR_MAPPING_CACHE.get(vendor_name) or _AI_VENDOR_MAPPING_CACHE.get(v_upper)
    if cached_party:
        c_upper = cached_party.upper()
        if c_upper in description.upper() or c_upper in p_upper or p_upper in c_upper:
            _AI_VERIFIED_PAIRS[cache_key] = True
            return True
        else:
            _AI_VERIFIED_PAIRS[cache_key] = False
            return False

    # If already batch-resolved, do not make individual blocking LLM calls
    if _AI_VENDOR_MAPPING_CACHE:
        _AI_VERIFIED_PAIRS[cache_key] = False
        return False

    # Call AI LLM for semantic verification with strict timeout
    llm = get_react_llm()
    if llm is None:
        return False

    prompt = f"""You are an autonomous AI CFO entity resolver.
Does the bank transaction party "{party}" (from memo "{description}") correspond to invoice vendor "{vendor_name}"?
Consider corporate mergers, subsidiaries, Indian entities (e.g., Akamai for Linode, Amazon Internet Services for AWS, Microsoft for GitHub).
Answer with a JSON object: {{"match": true/false, "reason": "brief rationale"}}
"""
    try:
        res = await asyncio.wait_for(llm.ainvoke(prompt), timeout=4.0)
        content = res.content.strip()
        if content.startswith("```"):
            content = re.sub(r"^```(?:json)?\n", "", content)
            content = re.sub(r"\n```$", "", content)
        data = json.loads(content)
        match_val = bool(data.get("match", False))
        _AI_VERIFIED_PAIRS[cache_key] = match_val
        if match_val:
            logger.info("🧠 AI Entity Match Confirmed: Vendor '%s' matches '%s' (%s)", vendor_name, party, data.get("reason"))
        return match_val
    except Exception as e:
        logger.warning("AI entity pair check failed for '%s' vs '%s': %s", vendor_name, party, e)
        _AI_VERIFIED_PAIRS[cache_key] = False
        return False


async def resolve_core_brands_with_ai(
    entities: List[str],
) -> Dict[str, str]:
    """Ask LLM upfront in a single batch to extract canonical Core Brand Identities.
    
    Dynamically strips out all:
    - Geographic / country / regional words (e.g. India, US, APAC, UK, Global, International)
    - Corporate legal suffixes (e.g. Pvt, Ltd, Inc, Corp, Corporation, LLC, GmbH, Pty, Co, Company)
    - Generic industry / service terms (e.g. Software, Systems, Cloud, Labs, Business, Services, Solutions, Technologies, Tech, Communications, Payments)
    - Bank wire / memo / transaction codes (e.g. NEFT, IMPS, RTGS, WIRE, INSTALMENT, TRF, CLEARED, CR, DR)
    
    Returns mapping: {entity: core_brand_lower} (e.g. 'zendesk', 'salesforce', 'canva', 'linode', 'atlassian', 'zoom', 'office supplies')
    """
    cleaned_entities = []
    seen = set()
    for e in entities:
        if not e:
            continue
        c = str(e).strip()
        if len(c) >= 2 and c.upper() not in seen:
            seen.add(c.upper())
            cleaned_entities.append(c)

    unresolved = [
        e for e in cleaned_entities
        if e.upper() not in _AI_CORE_BRAND_CACHE and clean_party_name(e).upper() not in _AI_CORE_BRAND_CACHE
    ]
    if not unresolved:
        return {e: _AI_CORE_BRAND_CACHE.get(e.upper(), "") for e in cleaned_entities}

    llm = get_react_llm()
    if llm is None:
        logger.warning("No LLM available for AI Core Brand extraction")
        return {e: _AI_CORE_BRAND_CACHE.get(e.upper(), "") for e in cleaned_entities}

    # Process in chunks of up to 50 entities
    chunk_size = 50
    for i in range(0, len(unresolved), chunk_size):
        chunk = unresolved[i : i + chunk_size]
        prompt = f"""You are an autonomous AI CFO Brand Identity & Stop-Token Agent.
Your job is to identify the unique canonical Core Brand Identity for business vendors and bank transaction party/memo descriptions.

CRITICAL INSTRUCTIONS:
1. Strip away all generic words:
   - Geographic, country, and regional words (e.g., India, US, USA, APAC, UK, EU, Global, International, Singapore, Ireland).
   - Legal corporate suffixes (e.g., Pvt, Ltd, Private, Limited, Inc, Incorporated, Corp, Corporation, LLC, GmbH, Pty, Co, Company).
   - Generic business or industry words (e.g., Software, Systems, Cloud, Labs, Business, Services, Solutions, Technologies, Tech, Communications, Payments, Platform, Media, Group).
   - Bank wire, memo, or transaction noise (e.g., NEFT, IMPS, RTGS, WIRE, INSTALMENT, TRF, CLEARED, CR, DR, UTR numbers, dates, references).
2. Resolve corporate acquisitions, subsidiaries, parent companies, and Indian registered corporate names to their canonical core brand (e.g., Linode / Akamai -> "linode", AWS / Amazon Internet Services -> "amazon", GitHub / Microsoft -> "github").
3. Return ONLY the unique, canonical core brand name in lowercase (e.g.:
   "Zendesk India" -> "zendesk",
   "Salesforce India Pvt Ltd" -> "salesforce",
   "Canva India" -> "canva",
   "Atlassian Pty Ltd" -> "atlassian",
   "Zoom Video Communications Inc" -> "zoom",
   "Datadog APM" -> "datadog",
   "Slack Technologies" -> "slack",
   "Dropbox Business" -> "dropbox",
   "Office Supplies Co" -> "office supplies",
   "Amazon Business" -> "amazon",
   "Google Cloud India" -> "google").
4. If an entry is pure noise, a generic bank charge, or has no distinct brand identity, map it to empty string "".

Entities to resolve:
{json.dumps(chunk, indent=2)}

Return ONLY a valid JSON dictionary where each key is the exact input entity string and each value is the extracted core brand name in lowercase. Do not include any explanations, markdown code blocks, or text outside the JSON.
"""
        try:
            res = await llm.ainvoke(prompt)
            content = res.content.strip()
            match = re.search(r"\{.*\}", content, re.DOTALL)
            if match:
                content = match.group(0)
            elif content.startswith("```"):
                content = re.sub(r"^```(?:json)?\n", "", content)
                content = re.sub(r"\n```$", "", content)

            mapping = json.loads(content)
            for k, val in mapping.items():
                k_str = str(k).strip()
                brand_str = str(val or "").strip().lower()
                brand_str = re.sub(r"[^\w\s-]", "", brand_str).strip()
                _AI_CORE_BRAND_CACHE[k_str] = brand_str
                _AI_CORE_BRAND_CACHE[k_str.upper()] = brand_str
                k_clean = clean_party_name(k_str)
                if k_clean:
                    _AI_CORE_BRAND_CACHE[k_clean] = brand_str
                    _AI_CORE_BRAND_CACHE[k_clean.upper()] = brand_str
                logger.info("🏷️ AI Core Brand: '%s' -> '%s'", k_str, brand_str)
        except Exception as e:
            logger.warning("AI Core Brand batch resolution failed for chunk: %s", e)

    return {e: _AI_CORE_BRAND_CACHE.get(e.upper(), "") for e in cleaned_entities}


async def get_core_brand_async(entity_or_desc: Optional[str]) -> str:
    """Retrieve the AI-extracted Core Brand Identity for a vendor name or bank description."""
    if not entity_or_desc:
        return ""
    clean = str(entity_or_desc).strip()
    if not clean:
        return ""

    # Check direct cache
    for candidate in (clean, clean.upper(), clean_party_name(clean)):
        if candidate and candidate in _AI_CORE_BRAND_CACHE:
            return _AI_CORE_BRAND_CACHE[candidate]

    # Try extracting party from description
    party = extract_party_from_description(clean)
    if party:
        for candidate in (party, party.upper(), clean_party_name(party)):
            if candidate and candidate in _AI_CORE_BRAND_CACHE:
                return _AI_CORE_BRAND_CACHE[candidate]

    # Fallback to on-demand AI resolution if missing
    resolved = await resolve_core_brands_with_ai([clean])
    return resolved.get(clean) or resolved.get(clean.upper()) or ""


def get_core_brand_sync(entity_or_desc: Optional[str]) -> str:
    """Retrieve the cached AI-extracted Core Brand Identity without awaiting."""
    if not entity_or_desc:
        return ""
    clean = str(entity_or_desc).strip()
    for candidate in (clean, clean.upper(), clean_party_name(clean)):
        if candidate and candidate in _AI_CORE_BRAND_CACHE:
            return _AI_CORE_BRAND_CACHE[candidate]
    party = extract_party_from_description(clean)
    if party:
        for candidate in (party, party.upper(), clean_party_name(party)):
            if candidate and candidate in _AI_CORE_BRAND_CACHE:
                return _AI_CORE_BRAND_CACHE[candidate]
    return ""


def is_core_brand_match(brand1: Optional[str], brand2: Optional[str]) -> bool:
    """Check if two brand identities match, blocking generic and cross-vendor associations."""
    if not brand1 or not brand2:
        return False
    b1 = brand1.strip().lower()
    b2 = brand2.strip().lower()
    if not b1 or not b2:
        return False
    if b1 == b2:
        return True
    b1_clean = re.sub(r"[^\w\s]", "", b1).strip()
    b2_clean = re.sub(r"[^\w\s]", "", b2).strip()
    if b1_clean == b2_clean:
        return True
    return False


# Dynamic AI Co-Partner / Parent Company Brand Cache: vendor_brand_lower -> Set[ledger_brand_lower]
_AI_COPARTNER_BRAND_CACHE: Dict[str, Set[str]] = defaultdict(set)


async def resolve_copartner_brands_with_ai(
    vendor_brands: List[str],
    ledger_brands: List[str],
) -> Dict[str, Set[str]]:
    """Ask LLM to dynamically identify corporate parent companies, subsidiaries,
    acquirers, and payment co-partners between invoice vendor brands and bank ledger brands.

    E.g.:
    - 'github' <-> 'microsoft' (Microsoft owns GitHub and pays/settles GitHub invoices)
    - 'linode' <-> 'akamai' (Akamai acquired Linode)
    - 'aws' <-> 'amazon' (Amazon Web Services / Amazon)
    - 'slack' <-> 'salesforce' (Salesforce owns Slack)
    - 'instagram' / 'whatsapp' <-> 'meta'

    Returns mapping: {vendor_brand_lower: Set[ledger_brand_lower]}
    """
    clean_v_brands = []
    seen_v = set()
    for v in vendor_brands:
        if not v:
            continue
        vb = v.strip().lower()
        if len(vb) >= 2 and vb not in seen_v:
            seen_v.add(vb)
            clean_v_brands.append(vb)

    clean_l_brands = []
    seen_l = set()
    for l in ledger_brands:
        if not l:
            continue
        lb = l.strip().lower()
        if len(lb) >= 2 and lb not in seen_l:
            seen_l.add(lb)
            clean_l_brands.append(lb)

    if not clean_v_brands or not clean_l_brands:
        return {v: _AI_COPARTNER_BRAND_CACHE.get(v, set()) for v in clean_v_brands}

    unresolved_v = [v for v in clean_v_brands if v not in _AI_COPARTNER_BRAND_CACHE]
    if not unresolved_v:
        return {v: _AI_COPARTNER_BRAND_CACHE.get(v, set()) for v in clean_v_brands}

    llm = get_react_llm()
    if llm is None:
        logger.warning("No LLM available for AI co-partner brand resolution")
        return {v: _AI_COPARTNER_BRAND_CACHE.get(v, set()) for v in clean_v_brands}

    prompt = f"""You are an autonomous AI CFO Corporate Entity & Parent Company Resolver.
Your task is to identify corporate parent companies, holding entities, subsidiaries, corporate acquisitions, and payment co-partners between invoice vendor brands and bank ledger brands.

For example:
- GitHub is owned by Microsoft (Microsoft pays or settles GitHub invoices).
- Linode was acquired by Akamai (Akamai pays Linode invoices).
- AWS (Amazon Web Services) is a subsidiary of Amazon (Amazon pays AWS invoices).
- Slack is owned by Salesforce.
- Instagram / WhatsApp are owned by Meta / Facebook.

Invoice Vendor Brands:
{json.dumps(unresolved_v, indent=2)}

Available Bank Ledger Brands:
{json.dumps(clean_l_brands, indent=2)}

CRITICAL INSTRUCTIONS:
1. ONLY associate an invoice vendor brand with a bank ledger brand if there is a real, legitimate corporate ownership, parent-subsidiary, merger/acquisition, or direct payment partner relationship in your knowledge base.
2. DO NOT make arbitrary associations. If a vendor brand has no parent or partner among the bank ledger brands, map it to an empty list [].
3. Return ONLY a valid JSON dictionary where each key is an Invoice Vendor Brand (lowercase) and each value is a list of matching Bank Ledger Brands (lowercase) from the provided list. Do not include markdown code fences or explanatory text.
"""
    try:
        res = await llm.ainvoke(prompt)
        content = res.content.strip()
        match = re.search(r"\{.*\}", content, re.DOTALL)
        if match:
            content = match.group(0)
        elif content.startswith("```"):
            content = re.sub(r"^```(?:json)?\n", "", content)
            content = re.sub(r"\n```$", "", content)

        mapping = json.loads(content)
        for v, partners in mapping.items():
            v_clean = str(v).strip().lower()
            if isinstance(partners, list):
                partner_set = set(str(p).strip().lower() for p in partners if p and str(p).strip().lower() in clean_l_brands)
            elif isinstance(partners, str) and partners.strip().lower() in clean_l_brands:
                partner_set = {partners.strip().lower()}
            else:
                partner_set = set()
            _AI_COPARTNER_BRAND_CACHE[v_clean] = partner_set
            if partner_set:
                logger.info("🏢 AI Co-Partner Resolution: '%s' -> %s", v_clean, list(partner_set))
    except Exception as e:
        logger.warning("AI Co-Partner brand resolution failed: %s", e)

    return {v: _AI_COPARTNER_BRAND_CACHE.get(v, set()) for v in clean_v_brands}


async def get_copartner_brands_async(
    vendor_brand: str,
    available_ledger_brands: Optional[List[str]] = None,
) -> Set[str]:
    """Retrieve verified co-partner / parent company brands for an invoice vendor brand."""
    if not vendor_brand:
        return set()
    vb = vendor_brand.strip().lower()
    if vb in _AI_COPARTNER_BRAND_CACHE:
        return _AI_COPARTNER_BRAND_CACHE[vb]

    if available_ledger_brands:
        await resolve_copartner_brands_with_ai([vb], available_ledger_brands)
        return _AI_COPARTNER_BRAND_CACHE.get(vb, set())

    return set()


def is_copartner_brand_match(vendor_brand: Optional[str], ledger_brand: Optional[str]) -> bool:
    """Check if ledger_brand is a verified corporate parent / subsidiary / co-partner of vendor_brand."""
    if not vendor_brand or not ledger_brand:
        return False
    vb = vendor_brand.strip().lower()
    lb = ledger_brand.strip().lower()
    if not vb or not lb:
        return False
    partners = _AI_COPARTNER_BRAND_CACHE.get(vb, set())
    return lb in partners


