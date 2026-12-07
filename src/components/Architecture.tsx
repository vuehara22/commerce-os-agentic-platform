import {
  ArrowRight,
  Boxes,
  Database,
  GitBranch,
  LockKeyhole,
  Network,
  Plug,
  ScanLine,
  ShieldCheck,
  TextSearch,
  Workflow,
} from "lucide-react";
import styles from "./section.module.css";

const flow = [
  { icon: Database, title: "Synthetic commerce data", description: "Orders, inventory, ad spend, returns, and operating costs." },
  { icon: Workflow, title: "Audit orchestrator", description: "Runs five specialized agents against the same dataset and records each execution." },
  { icon: ScanLine, title: "Findings and evidence", description: "Ranks recommendations by severity and exposes the data behind each finding." },
  { icon: ShieldCheck, title: "Human review", description: "Records a decision on proposed sensitive actions in the sandbox." },
];

const tools = [
  { name: "get_inventory", description: "Read product inventory and availability records." },
  { name: "get_orders", description: "Retrieve synthetic Shopify order records." },
  { name: "get_returns", description: "Retrieve synthetic return records." },
  { name: "get_revenue_metrics", description: "Calculate aggregate revenue and risk metrics." },
  { name: "search_store_policies", description: "Find relevant policies in the synthetic store catalog." },
  { name: "create_recommendation", description: "Record a structured recommendation." },
  { name: "request_human_approval", description: "Queue an approval request for human review." },
];

const production = [
  { title: "Commerce ingestion", description: "Validate Shopify Admin GraphQL against a development store. Ingest events through signed webhooks and reconcile with scheduled backfills." },
  { title: "Durable workflows", description: "Persist runs, findings, and approvals in tenant-scoped storage. Use queued jobs with bounded retries and idempotency keys." },
  { title: "Merchant identity", description: "Add Shopify OAuth, role-based access, tenant authorization, and scope-managed credentials." },
  { title: "Operational monitoring", description: "Track ingestion freshness, audit latency, approval decisions, and recommendation quality. Alert on failed jobs and stale data." },
];

export function Architecture() {
  return (
    <section className={styles.section} aria-labelledby="architecture-heading">
      <header className={styles.pageHeader}>
        <h1 id="architecture-heading">Architecture</h1>
        <p>Trace how CommerceOS AI moves from commerce data to evidence-backed recommendations and human review.</p>
      </header>

      <div className={styles.panel}>
        <div className={styles.panelHeading}>
          <div className={styles.icon}><Network size={19} aria-hidden="true" /></div>
          <div>
            <h2>Implemented data flow</h2>
            <p>The interactive audit uses the synthetic dataset and deterministic business rules by default.</p>
          </div>
        </div>
        <ol className={styles.flow}>
          {flow.map(({ icon: Icon, title, description }, index) => (
            <li key={title}>
              <Icon size={21} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{description}</p>
              {index < flow.length - 1 && <ArrowRight className={styles.flowArrow} size={16} aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </div>

      <div className={styles.architectureGrid}>
        <div className={styles.panel}>
          <div className={styles.panelHeading}>
            <div className={styles.icon}><Plug size={19} aria-hidden="true" /></div>
            <div>
              <h2>Model Context Protocol tools</h2>
              <p>The standalone MCP server uses the official TypeScript SDK and stdio transport.</p>
            </div>
          </div>
          <ul className={styles.toolList}>
            {tools.map(({ name, description }) => (
              <li key={name}>
                <code>{name}</code>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.architectureStack}>
          <div className={styles.panel}>
            <div className={styles.panelHeading}>
              <div className={styles.icon}><Boxes size={19} aria-hidden="true" /></div>
              <div>
                <h2>Agent orchestration</h2>
                <p>Inventory, Returns, Revenue, Support, and Risk agents return recommendations with evidence. The execution trace records tool calls, duration, and errors.</p>
              </div>
            </div>
          </div>
          <div className={styles.panel}>
            <div className={styles.panelHeading}>
              <div className={styles.icon}><LockKeyhole size={19} aria-hidden="true" /></div>
              <div>
                <h2>Sandbox security boundary</h2>
                <p>The public demo uses synthetic commerce data. Approvals record sandbox decisions. Refunds, Shopify mutations, and outbound communications are outside the execution boundary.</p>
              </div>
            </div>
          </div>
          <div className={styles.panel}>
            <div className={styles.panelHeading}>
              <div className={styles.icon}><TextSearch size={19} aria-hidden="true" /></div>
              <div>
                <h2>Optional executive summary</h2>
                <p>A server-side model can summarize completed findings when configured. Business rules still calculate the impact and rank recommendations. If the provider fails, the audit returns the deterministic result and records the error.</p>
              </div>
            </div>
          </div>
          <div className={styles.panel}>
            <div className={styles.panelHeading}>
              <div className={styles.icon}><GitBranch size={19} aria-hidden="true" /></div>
              <div>
                <h2>Shopify Admin GraphQL adapter</h2>
                <p>The standalone read adapter accepts server-side credentials. The public audit uses the synthetic dataset and live-store verification is pending.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.panel}>
        <div className={styles.panelHeading}>
          <div className={styles.icon}><GitBranch size={19} aria-hidden="true" /></div>
          <div>
            <h2>Proposed production architecture</h2>
            <p>Infrastructure and controls planned for a merchant implementation.</p>
          </div>
        </div>
        <ul className={styles.production}>
          {production.map(({ title, description }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
