# Reconciliation workflow

Use the matching rules in the main frontend or send JSON to `POST /api/agent/run-reconciliation`. The settings apply to a single run. Company requests need an authorized `X-Company-ID`. Without it or a company query parameter, the workflow uses the user's personal records only. Existing records without a company stay personal.

## How a run settles invoices

[agent.py](agent.py) runs a deterministic LangGraph workflow. PostgreSQL locks the eligible invoices and free receipts in a consistent order. Payment decisions commit in one transaction. Future scheduled invoices wait for their reconciliation date, falling back to their due date.

1. Reserve eligible receipts for existing partial balances. Check direct merchant names and cached parent relationships for new invoices. Prefer an exact single deposit, then an exact split, then fee-adjusted matches. Ties and competing claims stay open for review.
2. Verify remaining company names using [Wikidata](relationships/wikidata.py) and optionally [EDGAR](relationships/edgar.py). A parent receipt requires a matching invoice reference or a transaction date within three days of issue or due date. Parent and subsidiary receipts can contribute to the same invoice.
3. Check a single deposit for an exact amount and the same reference or date evidence. Conflicting references block a match.
4. Apply reserved payments to prior balances. A fee on the cumulative settlement requires evidence in a new receipt memo. Keep the linked payment history.
5. Record clear underpayments as partial payments. Unresolved new invoices go to human review. Remaining receipts are available from `GET /api/reconciliation/unallocated?offset=0` in pages of 20.

[matching.py](matching.py) limits the search to 20,000 combinations per pool. Oversized searches go to review. [storage.py](storage.py) records each allocation in cents and charges the approved fee once. The audit compares paid face value plus active partial receipts minus approved fees with matched deposits.

## Settings

| JSON field | Default | Effect |
| --- | --- | --- |
| combination_limit | 5 | 1–10 payments or invoices per group. Use 1 for singles. |
| allow_many_to_one | false | Allow one deposit to pay a unique exact group with references or date evidence. |
| expected_fee_pct | 5 | Percentage ceiling, 0–25. |
| max_fee_amount | 100 | Absolute fee ceiling. Zero in either fee control disables fee tolerance. |
| special_instructions | empty | Optional fee percentage or dollar override, for example “Allow 2% fee on Acme”. |
| verify_relationships | true | Enable cached and external company verification. |
| match_by_value | true | Enable single exact-value matching. |
| complete_partials | true | Apply new receipts to existing partial balances. |
| detect_partials | true | Record new partial payments. |

## Operations

Startup creates `payment_allocations` and `global_vendor_relationships` through database initialization. No historical payments are fabricated or assigned to a company. Verified legacy partial links are checked against the original ledger.

Set `SEC_USER_AGENT` to an identifying application name and contact email in the backend environment to enable EDGAR. Wikidata receives normalized eligible vendor names. EDGAR uses its registrant directory and the latest 10-K Exhibit 21. Remote lookups have a 12-second total budget and are disabled when `TESTING=true`. Missing evidence leaves other enabled matching stages available.

Only verified public name pairs, source URLs and timestamps are shared globally. Reads never extend the 96-hour lifetime. Expired entries immediately become ineligible and are deleted on the next cache lookup or by the running API's five-minute cleanup task. Invoice-specific evidence stays with its allocation.
