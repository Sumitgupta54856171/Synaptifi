"""Resolve a unique company label and active, referenced P749 claims."""
import re
from datetime import date

from ..identity import name

API = "https://www.wikidata.org/w/api.php"


async def query(client, **params):
    response = await client.get(API, params={"format": "json", "language": "en", **params})
    response.raise_for_status()
    return response.json()


def active(claim):
    if claim.get("rank") == "deprecated" or not claim.get("references"):
        return False
    qualifiers = claim.get("qualifiers", {})
    if "P582" in qualifiers:
        return False
    for start in qualifiers.get("P580", []):
        value = start.get("datavalue", {}).get("value", {}).get("time", "")
        if not value.startswith("+") or value[1:11] > date.today().isoformat():
            return False
    return True


async def parents(client, vendor):
    hits = await query(client, action="wbsearchentities", search=vendor, limit=10)
    ids = {item["id"] for item in hits.get("search", [])
           if name(item.get("label", "")) == vendor and re.fullmatch(r"Q\d+", item["id"])}
    if len(ids) != 1:
        return {}
    entity = ids.pop()
    data = await query(client, action="wbgetentities", ids=entity, props="claims")
    claims = data["entities"][entity]["claims"].get("P749", [])
    targets = {c["mainsnak"].get("datavalue", {}).get("value", {}).get("id")
               for c in claims if active(c)}
    targets.discard(None)
    if len(targets) != 1:
        return {}
    parent = targets.pop()
    labels = await query(client, action="wbgetentities", ids=parent, props="labels", languages="en")
    label = labels["entities"][parent]["labels"]["en"]["value"]
    return {name(label): f"https://www.wikidata.org/wiki/{entity}#P749"}
