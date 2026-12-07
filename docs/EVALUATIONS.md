# Evaluations

Run the checks in the README against the exact revision under review. Automated checks exercise the synthetic sandbox. A passing check does not establish an outcome in a live merchant environment.

## Verification matrix

| Check | What it evaluates |
| --- | --- |
| Business calculations | Correctness of deterministic metrics and estimates using known inputs |
| Orchestration | Agent execution, ordered recommendations, and observable failure handling |
| Approval transitions | Pending requests accept eligible decisions and reject invalid transitions |
| MCP unit tests and smoke | Registered tools, input validation, structured responses, and communication over stdio |
| Shopify adapter tests | Request and response behavior with mocked dependencies |
| Playwright | Primary audit workflow from the workspace |
| Lint, typecheck, and build | Code checks and production build compatibility |

## Evaluation for a merchant pilot

Create a merchant-approved reference set using representative periods and documented edge cases. Require analysts to classify each high-priority recommendation by evidence sufficiency, business relevance, and feasibility. Record false positives and missed cases, then choose and version the rule thresholds with the operations team.

Evaluate optional model summaries separately for unsupported facts, misleading emphasis, missing uncertainty, and any changes in dollar amounts. An external model call can fail independently of deterministic execution. Retain the deterministic output and record the provider result independently.

Use downstream records to measure realized contribution and labor savings. Keep estimates, approved actions, applied actions, and realized outcomes as separate fields.
