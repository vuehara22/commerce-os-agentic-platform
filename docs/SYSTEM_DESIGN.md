# System Design

## Metric definitions

The snapshot is anchored to November 30, 2026. Currency values are in USD.

| Measure | Interpretation |
| --- | --- |
| Monthly revenue | Merchandise revenue attributed to the November order cohort, net of discounts and attributed refunds within the measurement window |
| Revenue at risk | Projected stockout-related sales exposure over 30 days at catalog prices |
| Inventory exposure | Inventory cost above 60 days of modeled coverage |
| Return rate | Returned units divided by units sold for the measured order cohort |
| Recoverable margin | Combined estimates from eligible recommendations, accounting for overlapping opportunities |
| Pending approvals | Sensitive proposals awaiting an explicit review in the sandbox |
| Agent activity | Activity from the current audit session |

Revenue exposure, margin recovery, and excess inventory cost represent different quantities. Adding them together would mix a sales forecast, a contribution estimate, and balance sheet exposure.

## Execution model

The specialist agents use typed input data and return evidence and proposed actions. The audit assembles their results, records durations and failures, and prioritizes recommendations. Optional language model use is limited to summarization. Revenue and margin calculations and proposal generation remain deterministic.

Each audit runs in a single web request and streams per-agent results as newline-delimited JSON. This keeps the small synthetic workload easy to run. Larger workloads should use versioned snapshots, merchant-scoped jobs, bounded concurrency, and retries. Store failure outcomes and partial results with a run ID so operators can see which observations were available at decision time.

## Production data and scale

- Normalize currency, discounts, refunds, cancellations, and attribution windows before choosing a margin definition with finance.
- Reconcile backfills against Shopify and ancillary sources. Use incremental data ingestion and periodic reconciliation for delayed events and gaps.
- Persist tenant, input snapshot version, rule version, and evidence references for each finding. Use stable idempotency keys when saving decisions and processing queued operations.
- Archive raw and derived records on separate retention schedules. Partition workloads by tenant and snapshot to make high-volume merchants predictable.
- Evaluate proposal drift by merchant, category, and order volume. Revisit thresholds when behavior changes enough to affect operational precision.

## Reuse across products

Keep evidence and approval contracts independent of data access. A new domain can supply its own normalized snapshot, evaluation functions, and impact model while reusing the audit entry point, recommendation presentation, trace inspection, and approval patterns. Start with deterministic rules and fixed test fixtures for each new policy; add model-generated summaries when the domain requires narrative synthesis.

Keep Shopify-specific assumptions in the commerce rules and adapter. For example, inventory cover and return cohort calculations should remain specific to the operating model, while durations, evidence provenance, and approval transitions can be shared.
