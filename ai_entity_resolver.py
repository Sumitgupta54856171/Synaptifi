"""AI Entity Resolver for AutoCFO.

Uses the active AI LLM (openai.gpt-6-luna / Vercel / Fireworks) to resolve
vendor names, subsidiaries, parent companies, Indian legal entity names,
and banking party descriptions dynamically WITHOUT hardcoded dictionaries .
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
