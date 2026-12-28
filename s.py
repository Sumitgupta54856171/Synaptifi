import requests
import json
import time
import re
import os

from bs4 import BeautifulSoup
from urllib.parse import urljoin

SESSION = requests.Session()

SESSION.headers.update({
    "User-Agent": "LearnToInvest " + os.getenv(
        "SEC_CONTACT",
        "your-real-email@example.com"
    )
})


def request(url):
    time.sleep(0.3)

    response = SESSION.get(url, timeout=30)
    response.raise_for_status()

    return response


def search_company(ticker):
    data = request(
        "https://www.sec.gov/files/company_tickers.json"
    ).json()

    for company in data.values():
        if company["ticker"].upper() == ticker.upper():
            return {
                "name": company["title"],
                "ticker": company["ticker"],
                "cik": str(company["cik_str"]).zfill(10)
            }

    return None


def get_latest_annual_report(cik):
    url = (
        "https://data.sec.gov/submissions/"
        f"CIK{cik}.json"
    )

    data = request(url).json()
    filings = data["filings"]["recent"]

    for i, form in enumerate(filings["form"]):
        if form in ("10-K", "20-F", "40-F"):
            accession = filings["accessionNumber"][i]

            folder = accession.replace("-", "")

            base_url = (
                "https://www.sec.gov/Archives/edgar/data/"
                f"{int(cik)}/{folder}/"
            )

            return {
                "form": form,
                "filing_date": filings["filingDate"][i],
                "accession": accession,
                "index_url": (
                    f"{base_url}{accession}-index.html"
                )
            }

    return None


def find_subsidiary_exhibits(report):
    response = request(report["index_url"])

    soup = BeautifulSoup(
        response.text,
        "html.parser"
    )

    exhibits = []

    for row in soup.select("table tr"):
        cells = row.find_all("td")

        if len(cells) < 4:
            continue

        document_type = cells[3].get_text(strip=True)

        if re.fullmatch(
            r"EX-21(?:\.\d+)?",
            document_type,
            re.IGNORECASE
        ):
            link = cells[2].find("a", href=True)

            if link:
                exhibits.append(
                    urljoin(
                        report["index_url"],
                        link["href"]
                    )
                )

    return list(dict.fromkeys(exhibits))


def extract_exhibit(url):
    response = request(url)

    soup = BeautifulSoup(
        response.text,
        "html.parser"
    )

    rows = []

    for row in soup.select("table tr"):
        cells = [
            cell.get_text(" ", strip=True)
            for cell in row.find_all(["td", "th"])
        ]

        cells = [cell for cell in cells if cell]

        if cells:
            rows.append(cells)

    return {
        "source_url": url,
        "table_rows": rows,
        "raw_text": soup.get_text("\n", strip=True)
    }


def get_company_details(ticker):
    company = search_company(ticker)

    if not company:
        return {"error": "Company not found"}

    report = get_latest_annual_report(
        company["cik"]
    )

    if not report:
        return {
            "company": company,
            "error": "Annual report not found"
        }

    urls = find_subsidiary_exhibits(report)

    return {
        "source": "SEC EDGAR",
        "company": company,
        "annual_report": report,
        "subsidiary_exhibits": [
            extract_exhibit(url) for url in urls
        ]
    }


if __name__ == "__main__":
    ticker = input("Enter stock symbol: ")

    result = get_company_details(ticker)

    print(json.dumps(result, indent=2))