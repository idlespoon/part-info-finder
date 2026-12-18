# Agent Cost Controls — Build 0.1.2

Supplier Discovery remains locally executable without paid services.

Default external spending authorization: **$0.00**

An available payment method is not authorization to incur charges.

## Hard limits

| Limit | Value |
|-------|-------|
| Maximum candidates per execution | 50 hard cap; default request 20 |
| Maximum research requests | 80 hard cap |
| Maximum AI requests | 0 |
| Maximum execution duration | 120 seconds |
| Maximum estimated cost | $0.00 until founder approval |
| Daily live-provider request budget | 0 for paid or unapproved providers; `osm_extract` daily budget is 5 after founder approval |

Research depth tightens those limits:

| Depth | Candidates | Research requests | Duration |
|-------|------------|-------------------|----------|
| Quick | 8 | 12 | 30s |
| Standard | 20 | 40 | 120s |
| Deep | 30 | 60 | 120s |

## Provider-specific limits

| Provider | Max requests per run | Daily budget | Timeout | Paid |
|----------|----------------------|--------------|---------|------|
| `demonstration` | 1 | 100 | 30s | No |
| `test_fixture` | 1 | 100 | 30s | No |
| `google_places` | 0 | 0 | 15s | Yes |
| `osm_overpass` | 0 | 0 | 25s | No |
| `osm_extract` | 2 | 5 | 120s | No |
| `census_geocoder` | 0 | 0 | 15s | No |

Google Places, public Overpass, and Census request caps stay at zero. `osm_extract` may run only after founder live-research approval, at `$0.00`.

## What is recorded

Each successful run stores:

- `researchRequestsUsed`
- `aiRequestsUsed`
- `estimatedCostUsd`
- `actualCostUsd`
- `unknownCosts`
- `dailyRequestBudget`
- `founderSpendingAuthorizedUsd`
- provider timeout
- bounded retry count

Usage is also appended to `usageLedger` in the local store.

Unknown costs stay unknown. They are not filled with guesses.

## Enforcement

- Invalid candidate counts fail input validation
- Research-request overruns fail the execution
- Duration overruns fail the execution
- Daily budget overruns fail the execution
- Paid AI requests are rejected at validation
- Paid provider calls are blocked while spending authorization is `$0.00`
- Rate-limit responses surface `RATE_LIMIT`
- Bounded retries do not repeat paid, licensing, authentication, or invalid-response failures
- No subscriptions are purchased
- No recurring paid services are activated

## Founder approval required before paid use

Any later paid provider must have an explicit founder approval covering:

- Provider
- Intended use
- Expected requests
- Published pricing
- Maximum authorized expenditure
- Data licensing restrictions
