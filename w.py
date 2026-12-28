import requests
import json
import re
import os

API_URL = "https://www.wikidata.org/w/api.php"
SPARQL_URL = "https://query.wikidata.org/sparql"

HEADERS = {
    "User-Agent": "LearnToInvest/1.0 (" + os.getenv(
        "WIKI_CONTACT",
        "your-real-email@example.com"
    ) + ")"
}


def search_company(name):
    response = requests.get(
        API_URL,
        params={
            "action": "wbsearchentities",
            "search": name,
            "language": "en",
            "format": "json",
            "type": "item",
            "limit": 10
        },
        headers=HEADERS,
        timeout=30
    )

    response.raise_for_status()

    return [
        {
            "id": item["id"],
            "name": item.get("label"),
            "description": item.get("description")
        }
        for item in response.json().get("search", [])
    ]


def get_company_details(qid):
    if not re.fullmatch(r"Q[1-9]\d*", qid):
        raise ValueError("Invalid Wikidata ID")

    query = """
    SELECT DISTINCT ?relation ?related ?relatedLabel
    WHERE {
        {
            wd:ENTITY p:P749 ?statement.
            ?statement ps:P749 ?related.
            BIND("parent" AS ?relation)
        }
        UNION
        {
            wd:ENTITY p:P355 ?statement.
            ?statement ps:P355 ?related.
            BIND("subsidiary" AS ?relation)
        }
        UNION
        {
            ?related p:P749 ?statement.
            ?statement ps:P749 wd:ENTITY.
            BIND("subsidiary" AS ?relation)
        }
        UNION
        {
            wd:ENTITY p:P127 ?statement.
            ?statement ps:P127 ?related.
            BIND("owner" AS ?relation)
        }

        ?statement wikibase:rank ?rank.

        FILTER(?rank != wikibase:DeprecatedRank)

        FILTER NOT EXISTS {
            ?statement pq:P582 ?end.
            FILTER(?end <= NOW())
        }

        FILTER NOT EXISTS {
            ?statement pq:P580 ?start.
            FILTER(?start > NOW())
        }

        SERVICE wikibase:label {
            bd:serviceParam wikibase:language "en".
        }
    }
    LIMIT 500
    """.replace("ENTITY", qid)

    response = requests.get(
        SPARQL_URL,
        params={
            "query": query,
            "format": "json"
        },
        headers={
            **HEADERS,
            "Accept": "application/sparql-results+json"
        },
        timeout=60
    )

    response.raise_for_status()

    rows = response.json()["results"]["bindings"]

    result = {
        "source": "Wikidata",
        "wikidata_id": qid,
        "source_url": f"https://www.wikidata.org/wiki/{qid}",
        "parents": [],
        "subsidiaries": [],
        "owners": []
    }

    mapping = {
        "parent": "parents",
        "subsidiary": "subsidiaries",
        "owner": "owners"
    }

    for row in rows:
        relation = row["relation"]["value"]
        url = row["related"]["value"]

        result[mapping[relation]].append({
            "id": url.rsplit("/", 1)[-1],
            "name": row["relatedLabel"]["value"],
            "url": url
        })

    return result


if __name__ == "__main__":
    company_name = input("Enter company name: ")

    companies = search_company(company_name)

    if not companies:
        print("No company found")
        raise SystemExit

    for index, company in enumerate(companies):
        print(index, company)

    selected = int(input("Select company index: "))

    result = get_company_details(
        companies[selected]["id"]
    )

    print(json.dumps(result, indent=2))