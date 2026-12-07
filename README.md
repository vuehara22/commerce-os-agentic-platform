# CommerceOS AI

**The AI Operations Command Center for Shopify Brands**

CommerceOS AI helps Shopify operators find revenue leakage, quantify exposure, and decide which action deserves a human review. Its sandbox audit connects orders, inventory, ad spend, returns, and operational costs for a fictional merchant. The demo works without an account or API key.

Built by [Valeria Uehara](https://valeriauehara.com/). Custom implementation engagements start at USD 10,000.

## Run locally

With Node.js 20.20 and npm installed, run:

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the commercial landing page or [http://localhost:3000/dashboard](http://localhost:3000/dashboard) for the operations workspace. Run an audit, inspect the execution traces, and review an action under **Approvals**.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run mcp:smoke
npm run build
npx playwright install chromium
npm run test:e2e
```

Run the Model Context Protocol (MCP) server over stdio with `npm run --silent mcp:server`. The smoke client starts its own server process and closes it when the check completes.

## What the demo covers

- A commercial landing page and executive workspace with synthetic metrics, five specialized agents, prioritized recommendations, execution traces, and a business impact calculator.
- An official-SDK MCP server and a separate read-only Shopify Admin GraphQL adapter. Shopify authentication and data access have not been verified against a live store.
- Human approval and rejection in the sandbox. Decisions cannot cause refunds, Shopify mutations, or outbound communications.
- Deterministic findings and calculations. An optional server-side model can summarize completed findings when configured. The default demo requires no paid services.

## Documentation

| Document | Contents |
| --- | --- |
| [Product](docs/PRODUCT.md) | Buyer, user workflows, hypotheses, and success criteria |
| [Business Case](docs/BUSINESS_CASE.md) | Economics, inputs, and pilot measurement |
| [Architecture](docs/ARCHITECTURE.md) | Implemented components, data flow, and production boundaries |
| [System Design](docs/SYSTEM_DESIGN.md) | Metric definitions, reliability, and scaling |
| [Security](docs/SECURITY.md) | Sandbox boundaries, credentials, and production controls |
| [Evaluations](docs/EVALUATIONS.md) | Test coverage and evaluation methodology |
| [Deployment](docs/DEPLOYMENT.md) | Local operation, configuration, CI, and release commands |
