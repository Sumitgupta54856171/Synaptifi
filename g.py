import requests
import json

BASE_URL = "https://api.gleif.org/api/v1"

HEADERS = {
    "Accept": "application/vnd.api+json"
}


def get_data(path, params=None):
    response = requests.get(
        f"{BASE_URL}/{path}",
        params=params,
        headers=HEADERS,
        timeout=30
    )

    if response.status_code == 404:
        return None

    response.raise_for_status()
    return response.json()


def format_company(record):
    entity = record["attributes"]["entity"]

    return {
        "lei": record["id"],
        "name": entity["legalName"]["name"],
        "country": entity["legalAddress"]["country"],
        "status": entity.get("status")
    }


def search_company(name):
    result = get_data(
        "lei-records",
        {
            "filter[entity.legalName]": name,
            "page[size]": 20
        }
    )

    return [
        format_company(record)
        for record in (result or {}).get("data", [])
    ]


def get_parent(lei, kind="direct"):
    result = get_data(
        f"lei-records/{lei}/{kind}-parent"
    )

    record = (result or {}).get("data")

    return format_company(record) if record else None


def get_children(lei, kind="direct"):
    result = get_data(
        f"lei-records/{lei}/{kind}-children",
        {"page[size]": 100}
    )

    return {
        "companies": [
            format_company(record)
            for record in (result or {}).get("data", [])
        ],
        "next_page": (result or {}).get(
            "links", {}
        ).get("next")
    }


def get_company_details(lei):
    record = get_data(f"lei-records/{lei}")

    if not record or not record.get("data"):
        raise ValueError("LEI not found")

    return {
        "source": "GLEIF",
        "company": format_company(record["data"]),
        "direct_parent": get_parent(lei),
        "ultimate_parent": get_parent(lei, "ultimate"),
        "direct_children": get_children(lei),
        "ultimate_children": get_children(lei, "ultimate")
    }


if __name__ == "__main__":
    company_name = input("Enter legal company name: ")

    companies = search_company(company_name)

    if not companies:
        print("No matching company found.")
        raise SystemExit

    for i, company in enumerate(companies):
        print(i, company)

    index = int(input("Select company index: "))

    result = get_company_details(
        companies[index]["lei"]
    )

    print(json.dumps(result, indent=2))