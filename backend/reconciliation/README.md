# Reconciliation workflow

The main frontend starts a preview with `POST /api/reconciliation/runs` and polls `GET /api/reconciliation/runs/{id}`. Use `POST /api/reconciliation/runs/{id}/cancel` to cancel a queued or running job. The synchronous endpoint `POST /api/agent/run-reconciliation` uses the same graph. Send `"preview": true` explicitly in API calls to avoid saving settlements. Company requests need an authorized `X-Company-ID`. Without it or a company query parameter, the workflow uses the user's personal records only.

## LangChain tools

[LangGraph](agent.py) controls two [LangChain tools](tools.py) in a fixed order.

1. `database_agent` reads eligible invoices, unallocated incoming receipts, previous payments and unexpired corporate links. The authenticated session determines the user and company. The tool accepts no SQL or account identifiers.
2. `decision` first asks Fireworks to verify plausible name variants. After matching, it checks the payment groups and requests a verdict for each proposal. Fireworks receives normalized party labels, amounts in cents and evidence flags. It can approve or flag a proposal. It cannot create allocations or change amounts.

The result reports `tool_calls` separately from `ai_requests`, `ai_responses` and `ai_reviewed`. Each decision stage skips requests if there are no candidates. A missing key, incomplete batch or malformed verdict fails the transaction. A valid rejection keeps the payment unallocated and records the reason. Set `FIREWORKS_API_KEY` and `FIREWORKS_MODEL` for both the API and the worker.

## How a run settles invoices

In save mode PostgreSQL locks the eligible invoices and free receipts in a consistent order. Payment decisions and final job status commit in one transaction. Previews calculate outcomes on detached records. Future scheduled invoices wait for their reconciliation date, falling back to their due date.

1. Reserve eligible receipts for existing partial balances. Check direct merchant names and cached parent relationships for new invoices. Prefer an exact single deposit, then an exact split, then fee-adjusted matches. Ties and competing claims stay open for review.
2. Verify remaining company names using [Wikidata](relationships/wikidata.py). A parent receipt requires a matching invoice reference or a transaction date within three days of issue or due date. Parent and subsidiary receipts can contribute to the same invoice.
3. Check a single deposit for an exact amount and the same reference or date evidence. Conflicting references block a match.
4. Apply reserved payments to prior balances. A fee on the cumulative settlement requires evidence in a new receipt memo. Keep the linked payment history.
5. Record clear underpayments as partial payments. Unresolved new invoices go to human review. Remaining receipts are available from `GET /api/reconciliation/unallocated?offset=0` in pages of 20.

[matching.py](matching.py) limits the search to 20,000 combinations per pool. Oversized searches go to review. [storage.py](storage.py) records each allocation in cents and charges the approved fee once. The audit compares paid face value plus active partial receipts minus approved fees with matched deposits.

## Settings

| JSON field | Default | Effect |
| --- | --- | --- |
| preview | false in API, true in frontend | Project statuses without changing invoices, payments, reminders or ownership links. Job metadata and preview results are stored. |
| retry_exceptions | false in API, true in frontend | Reconsider eligible unallocated reconciliation exceptions. |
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

Celery must claim the job within 60 seconds. The worker allows five minutes for the graph and checks cancellation during long model calls. A poll marks an abandoned running job as failed after seven minutes from submission. The frontend stops watching after seven and a half minutes. Check the recorded job state before retrying after a connection loss.

SEC EDGAR is disabled. Wikidata receives normalized eligible vendor names. Remote ownership lookups have a 12-second total budget and are disabled when `TESTING=true`. Missing evidence leaves other enabled matching stages available.

Only verified public name pairs, source URLs and timestamps are shared globally. Reads never extend the 96-hour lifetime. Expired entries immediately become ineligible. The API removes them every five minutes and save runs replace expired keys when verified again. Invoice-specific evidence stays with its allocation.
