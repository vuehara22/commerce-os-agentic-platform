# Security

## Sandbox controls

The public demo uses fabricated commerce records and requires no authentication or store credentials. It does not send messages, modify a store, or issue refunds. An approval records a decision about a sandbox proposal and cannot trigger a sensitive external operation. Dashboard audit history and approvals are stored in the current browser. Treat the sandbox as unsuitable for merchant data or confidential decisions.

The stand-alone Shopify adapter accepts server-side credentials and performs read operations. Its endpoints and input values are constrained by the adapter. Live Shopify queries are outside the default audit. Restrict live credentials to the minimum read scopes and store tokens in a server-side secret manager. Do not put tokens in browser variables, logs, screenshots, or Git history.

Optional LLM summaries require a server-side API key. Enabling the provider sends audit context to the configured model service. Use synthetic data with this prototype and review the provider's data processing terms before adapting the integration to merchant data.

The MCP server validates tool inputs and outputs. Recommendations and approval requests created through MCP are limited to its sandbox process. Avoid publishing MCP stdio as an unauthenticated remote service.

## Before adding merchant data

| Boundary | Production control |
| --- | --- |
| Merchant isolation | Per-tenant authorization enforced at storage, job, and API boundaries |
| Identity and access | SSO, least-privilege roles, short-lived credentials, and auditable approval authority |
| Ingestion and model use | Field-level minimization, redaction, provenance, and restrictions on model-visible data |
| External actions | Allowlisted operations, explicit approvals, idempotency, and a separate execution identity |
| Audit retention | Tamper-resistant events for access, findings, decisions, and any applied actions |
| Reliability | Rate limits, retry budgets, expiry for stale approvals, alerts, and incident response |
