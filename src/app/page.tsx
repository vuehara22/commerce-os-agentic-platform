import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Braces,
  ChartNoAxesCombined,
  CircleCheck,
  CircleDollarSign,
  FileSearch,
  Fingerprint,
  Layers3,
  ListChecks,
  Package,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { getMetrics } from "@/lib/commerce";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: { absolute: "CommerceOS AI | The AI Operations Command Center for Shopify Brands" },
  description:
    "Find margin leakage across inventory, returns, and paid media. Explore an operations command center built for Shopify brands.",
};

const problems = [
  {
    icon: Package,
    title: "Paid media keeps running as stock disappears",
    description:
      "Tie campaign spend to sell-through and available units so your team can act before traffic lands on a sold-out product.",
  },
  {
    icon: CircleDollarSign,
    title: "Bestsellers can still lose money",
    description:
      "Look past gross revenue to fees, shipping, discounts, and return costs. See which products are selling at a loss.",
  },
  {
    icon: RotateCcw,
    title: "Return spikes hide in aggregate reports",
    description:
      "Compare return patterns by product and reason to isolate the operational issues driving avoidable losses.",
  },
];

const workflow = [
  {
    icon: Layers3,
    title: "Bring operations data together",
    description:
      "Review orders, inventory, returns, ad spend, and operating costs in a shared model that connects each finding to its source.",
  },
  {
    icon: FileSearch,
    title: "Run an operations audit",
    description:
      "Five specialized agents assess inventory, returns, revenue, support, and operational risk. Review the evidence behind every prioritized recommendation.",
  },
  {
    icon: ListChecks,
    title: "Decide what moves forward",
    description:
      "Approve or reject sensitive proposals and inspect the execution trace. The sandbox records your decision and performs no live store actions.",
  },
];

const monthLabel = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

function compactCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function Brand() {
  return (
    <Link href="/" className={styles.brand} aria-label="CommerceOS AI home">
      <span className={styles.logomark}><Layers3 size={19} strokeWidth={2.3} aria-hidden="true" /></span>
      CommerceOS <span>AI</span>
    </Link>
  );
}

function CommandCenterPreview() {
  const metrics = getMetrics();
  const bars = getPreviewBars(metrics.revenueTrend);
  const cards = [
    { label: "Monthly revenue", value: compactCurrency(metrics.monthlyRevenue), icon: ChartNoAxesCombined },
    { label: "Revenue at risk", value: compactCurrency(metrics.revenueAtRisk), icon: ShieldCheck },
    { label: "Recoverable margin", value: compactCurrency(metrics.recoverableMargin), icon: CircleDollarSign },
  ];
  return (
    <div className={styles.previewFrame}>
      <div className={styles.previewToolbar}>
        <div className={styles.previewIdentity}><Boxes size={15} /> CommerceOS AI</div>
        <span className={styles.previewData}><i /> Synthetic data</span>
      </div>
      <div className={styles.previewShell}>
        <div className={styles.previewNav} aria-hidden="true">
          <div className={styles.previewNavActive}><Layers3 size={15} /><span>Overview</span></div>
          <div><Workflow size={15} /><span>AI Agents</span></div>
          <div><ScanLine size={15} /><span>Operations Audit</span></div>
          <div><Package size={15} /><span>Inventory</span></div>
          <div><RotateCcw size={15} /><span>Returns</span></div>
        </div>
        <div className={styles.previewMain}>
          <div className={styles.previewTitle}>
            <div><p>OPERATIONS WORKSPACE</p><h2>Executive overview</h2></div>
            <Link href="/dashboard" aria-label="Explore the dashboard"><ArrowUpRight size={19} /></Link>
          </div>
          <div className={styles.previewMetrics}>
            {cards.map(({ label, value, icon: Icon }) => (
              <div className={styles.previewCard} key={label}>
                <span><Icon size={13} /> {label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className={styles.previewChart}>
            <div className={styles.chartHeading}>
              <div><h3>Revenue trend</h3><p>Monthly Shopify revenue</p></div>
              <Activity size={17} />
            </div>
            <div className={styles.chartBody} aria-hidden="true">
              <div className={styles.bars}>
                {bars.map(({ month, height }) => (
                  <i key={month} style={{ height: `${height}%` }} />
                ))}
              </div>
              <div className={styles.chartAxis}>
                {bars.map(({ month }) => <span key={month}>{monthLabel.format(new Date(`${month}-01T00:00:00Z`))}</span>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function getPreviewBars(trend: ReturnType<typeof getMetrics>["revenueTrend"]) {
  const maximum = Math.max(1, ...trend.map(({ revenue }) => revenue));
  return trend.map(({ month, revenue }) => ({
    month,
    height: Math.max(0, (revenue / maximum) * 93),
  }));
}

export default function LandingPage() {
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Brand />
          <nav className={styles.headerNav} aria-label="Main navigation">
            <a href="#capabilities">Capabilities</a>
            <a href="#security">Security</a>
            <Link href="/dashboard/architecture">Architecture</Link>
          </nav>
          <Link className={styles.headerButton} href="/dashboard">Open sandbox <ArrowUpRight size={15} /></Link>
        </div>
      </header>
      <main>
        <section className={styles.hero}>
          <div className={`${styles.wrap} ${styles.heroInner}`}>
            <div className={styles.heroCopy}>
              <p className={styles.kicker}><span /> The AI operations command center for Shopify brands</p>
              <h1><span>Protect revenue.</span>{" "}<span>Automate operations.</span>{" "}<em>Make better commerce decisions.</em></h1>
              <p className={styles.lede}>
                See where inventory, returns, and ad spend put margin at risk. Turn the findings into decisions your team can review and act on.
              </p>
              <div className={styles.ctas}>
                <Link className={styles.primary} href="/dashboard">Explore the demo <ArrowRight size={18} /></Link>
                <a className={styles.heroTextLink} href="#capabilities">How it works <ArrowDown size={15} /></a>
              </div>
              <span className={styles.note}><CircleCheck size={15} /> No account required · Synthetic data</span>
            </div>
            <CommandCenterPreview />
          </div>
        </section>

        <section className={styles.signalStrip} aria-label="Data sources">
          <div className={styles.wrap}>
            <p>ONE VIEW ACROSS</p>
            <ul>
              <li><Package size={17} /> Inventory</li>
              <li><Boxes size={17} /> Orders</li>
              <li><RotateCcw size={17} /> Returns</li>
              <li><Activity size={17} /> Paid media</li>
              <li><CircleDollarSign size={17} /> Operating costs</li>
            </ul>
          </div>
        </section>

        <section className={`${styles.wrap} ${styles.section}`}>
          <div className={styles.sectionIntro}>
            <p className={styles.eyebrow}><ArrowDownRight size={15} /> THE COST OF FRAGMENTED DATA</p>
            <h2>Find the losses your reports miss.</h2>
            <p>Problems that span teams and systems rarely show up in a single dashboard. CommerceOS AI connects the data needed to see them.</p>
          </div>
          <div className={styles.grid}>
            {problems.map(({ icon: Icon, title, description }) => (
              <article className={styles.problem} key={title}>
                <span className={styles.problemIcon}><Icon size={22} strokeWidth={1.7} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="capabilities" className={styles.workflowSection}>
          <div className={`${styles.wrap} ${styles.section}`}>
            <div className={styles.sectionIntro}>
              <p className={styles.eyebrow}><Workflow size={16} /> OPERATIONS AUDIT</p>
              <h2>From finding to decision in one workflow.</h2>
            </div>
            <div className={styles.grid}>
              {workflow.map(({ icon: Icon, title, description }) => (
                <article className={styles.step} key={title}>
                  <Icon size={25} strokeWidth={1.7} />
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
            <Link className={styles.inlineLink} href="/dashboard/audit">Open Operations Audit <ArrowRight size={17} /></Link>
          </div>
        </section>

        <section id="security" className={`${styles.wrap} ${styles.section} ${styles.security}`}>
          <div className={styles.sectionIntro}>
            <p className={styles.eyebrow}><Fingerprint size={16} /> SECURITY & ARCHITECTURE</p>
            <h2>Keep operational decisions accountable.</h2>
            <p>Use deterministic rules to reproduce findings, inspect execution traces, and require human approval for sensitive recommendations.</p>
            <Link className={styles.inlineLink} href="/dashboard/architecture">Explore the architecture <ArrowUpRight size={17} /></Link>
          </div>
          <div className={styles.securityDetails}>
            <div><Braces size={22} /><div><h3>Typed tool boundaries</h3><p>The MCP server validates inputs and outputs. The Shopify Admin GraphQL adapter runs server-side, with live connectivity unverified.</p></div></div>
            <div><ShieldCheck size={22} /><div><h3>Sandbox by design</h3><p>The public demo uses synthetic records. It cannot issue refunds, change a Shopify store, or send external messages.</p></div></div>
          </div>
        </section>

        <section className={styles.impact}>
          <div className={`${styles.wrap} ${styles.impactInner}`}>
            <div>
              <p className={styles.eyebrow}><ChartNoAxesCombined size={16} /> BUSINESS IMPACT</p>
              <h2>Build a business case with your own assumptions.</h2>
              <p>Model potential revenue recovery, staff capacity, and implementation payback for your operations.</p>
            </div>
            <Link className={styles.primary} href="/dashboard/impact">Estimate impact <ArrowRight size={18} /></Link>
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <Brand />
          <div><span>Built by Valeria Uehara</span><a href="https://valeriauehara.com/">Discuss an implementation <ArrowUpRight size={15} /></a></div>
        </div>
      </footer>
    </div>
  );
}
