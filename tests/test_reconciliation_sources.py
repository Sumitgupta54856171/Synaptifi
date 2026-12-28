"""Public source parsing and failure isolation, without live requests."""
import httpx
import pytest

from backend.reconciliation.relationships import cache, edgar, wikidata


async def test_wikidata_current_referenced_parent():
    claim = {"references": [{"hash": "example"}], "mainsnak": {"datavalue": {"value": {"id": "Q2"}}}}
    expired = {**claim, "qualifiers": {"P582": [{}]}}
    assert not wikidata.active(expired)
    assert not wikidata.active({**claim, "references": []})
    responses = iter([
        {"search": [{"label": "Acme Inc", "id": "Q1"}]},
        {"entities": {"Q1": {"claims": {"P749": [claim]}}}},
        {"entities": {"Q2": {"labels": {"en": {"value": "Example Corporation"}}}}},
    ])
    async with httpx.AsyncClient(transport=httpx.MockTransport(
        lambda request: httpx.Response(200, json=next(responses))
    )) as client:
        assert await wikidata.parents(client, "acme") == {"example": "https://www.wikidata.org/wiki/Q1#P749"}


async def test_edgar_exhibit_only():
    def respond(request):
        path = request.url.path
        if path.endswith("company_tickers.json"):
            return httpx.Response(200, json={"0": {"title": "Example Corp", "cik_str": 9}})
        if path.endswith("CIK0000000009.json"):
            return httpx.Response(200, json={"filings": {"recent": {
                "form": ["10-K"], "accessionNumber": ["0000000009-25-000001"]}}})
        if path.endswith("-index.html"):
            return httpx.Response(200, text="<table><tr><td>1</td><td>List</td>"
                                  "<td><a>list.htm</a></td><td>EX-21.1</td></tr></table>")
        assert path.endswith("/list.htm")
        return httpx.Response(200, text="<table><tr><td>Acme Ltd</td><td>Delaware</td></tr></table>")

    async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
        assert await edgar.registrants(client) == {"example": 9}
        result = await edgar.subsidiaries(client, 9)
        assert list(result) == ["acme"] and result["acme"].endswith("/list.htm")


@pytest.mark.parametrize("failure", [True, False])
async def test_sec_is_disabled_and_wikidata_failures_propagate(monkeypatch, failure):
    monkeypatch.setenv("TESTING", "false")
    monkeypatch.setenv("SEC_USER_AGENT", "Test contact@example.org")

    async def parents(client, vendor):
        if failure:
            raise httpx.ReadTimeout("unavailable")
        return {"first": "wiki"}

    async def registrants(client):
        return {"second": 1}

    async def children(client, cik):
        return {"acme": "sec"}

    monkeypatch.setattr(wikidata, "parents", parents)
    monkeypatch.setattr(edgar, "registrants", registrants)
    monkeypatch.setattr(edgar, "subsidiaries", children)
    if failure:
        with pytest.raises(httpx.ReadTimeout):
            await cache.discover({"acme"}, {"first", "second"})
    else:
        result = await cache.discover({"acme"}, {"first", "second"})
        assert result == {("acme", "first"): "wiki"}
