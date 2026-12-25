"""Look for exact subsidiary names in a registrant's latest 10-K Exhibit 21."""
import asyncio
import re
import time

from lxml import html

from ..identity import name

SEC = "https://www.sec.gov"
_last_request = 0.0
_gate = asyncio.Lock()


async def fetch(client, url):
    global _last_request
    async with _gate:
        await asyncio.sleep(max(0, .2 - (time.monotonic() - _last_request)))
        _last_request = time.monotonic()
        response = await client.get(url)
    response.raise_for_status()
    return response


async def registrants(client):
    data = (await fetch(client, SEC + "/files/company_tickers.json")).json()
    names = {}
    for company in data.values():
        names.setdefault(name(company["title"]), set()).add(int(company["cik_str"]))
    return {label: next(iter(ids)) for label, ids in names.items() if len(ids) == 1}


async def subsidiaries(client, cik):
    response = await fetch(client, f"https://data.sec.gov/submissions/CIK{cik:010d}.json")
    recent = response.json()["filings"]["recent"]
    for form, accession in zip(recent["form"], recent["accessionNumber"]):
        if form != "10-K" or not re.fullmatch(r"\d{10}-\d{2}-\d{6}", accession):
            continue
        base = f"{SEC}/Archives/edgar/data/{cik}/{accession.replace('-', '')}/"
        index = html.fromstring((await fetch(client, base + accession + "-index.html")).content)
        for row in index.xpath("//tr"):
            cells = row.xpath("./td")
            if len(cells) < 4 or not re.fullmatch(r"EX-21(?:\.\d+)?", cells[3].text_content().strip(), re.I):
                continue
            filename = cells[2].text_content().strip()
            if not re.fullmatch(r"[\w.-]+\.html?", filename, re.I):
                continue
            document = html.fromstring((await fetch(client, base + filename)).content)
            return {name(cell.text_content()): base + filename
                    for cell in document.xpath("//tr/td[1]") if cell.text_content().strip()}
        break
    return {}
