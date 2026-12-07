# Architecture

The Next.js App Router serves the commercial landing page and operations workspace. A server-side audit runs deterministic analysis against a synthetic snapshot. A separately executable MCP server exposes validated sandbox tools over stdio. Both use the same domain concepts, and the dashboard trace describes the work performed by the audit engine. The dashboard keeps its sandbox activity in browser storage. The MCP server keeps its own recommendation and approval records in process memory.

```mermaid
flowchart LR
    Browser[Operations workspace] --> Web[Next.js server]
    Web --> Audit[Audit orchestration]
    Audit --> Agents[Five specialist agents]
    Agents --> Snapshot[Synthetic commerce data]
    Audit --> Results[Findings and execution traces]
    Results --> Browser
    Audit -. Optional summary .-> Model[Server-side LLM provider]
    Client[MCP client] -->|stdio| MCP[MCP server]
    MCP --> Snapshot
    MCP --> Records[Sandbox recommendations and approval requests]
    Adapter[Read-only Shopify GraphQL adapter] -. Configured separately .-> Shopify[Shopify Admin GraphQL API]
```

## MCP tools

| Tool | Purpose |
| --- | --- |
| `get_inventory` | Read synthetic inventory data |
| `get_orders` | Read synthetic order data |
| `get_returns` | Read synthetic returns |
| `get_revenue_metrics` | Read computed sandbox revenue metrics |
| `search_store_policies` | Search synthetic policy text |
| `create_recommendation` | Record a sandbox recommendation |
| `request_human_approval` | Create a pending sandbox decision request |

MCP tool calls run over stdio. The app's TypeScript engine records its own executed operations. Inspect the dashboard and MCP smoke check independently to verify those two entry points.

## Proposed production architecture

```mermaid
flowchart LR
    Sources[Shopify and approved operational sources] --> Ingest[Tenant-scoped ingestion]
    Ingest --> Store[Normalized commerce snapshots]
    Scheduler[On-demand or scheduled audit] --> Q[Job queue]
    Q --> Worker[Audit workers]
    Store --> Worker
    Worker --> DB[Findings and immutable audit events]
    DB --> UI[Authenticated operations workspace]
    UI --> Review[Role-based approval policy]
    Review --> Gateway[Allowlisted actions with idempotency]
```

Add per-tenant authentication, durable storage, job execution, source reconciliation, and monitored read access before integrating any live action. Keep a separate authorization boundary between generating proposals and applying approved actions.
