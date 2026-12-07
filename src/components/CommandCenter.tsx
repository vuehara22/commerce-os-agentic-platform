"use client";

import Link from "next/link";
import { useSyncExternalStore, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Boxes, Check,
   CircleAlert, CircleCheck, Clock3, Command, Cpu, DollarSign, FlaskConical,
  GitBranch, Layers3, LayoutDashboard, ListChecks, Menu, Package, Play, RotateCcw,
  ScanLine, ShieldCheck, Sparkles, TrendingUp, Workflow, X
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { decideApproval, type ApprovalStatus } from "@/lib/approvals";
import type { AgentExecution, AuditResult, CommerceMetrics } from "@/lib/commerce";
import { requestAudit } from "@/lib/audit-stream";
import { Architecture } from "./Architecture";
import { BusinessImpact } from "./BusinessImpact";
import css from "./command.module.css";

const nav = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "agents", label: "AI Agents", icon: Cpu },
  { key: "audit", label: "Operations Audit", icon: ScanLine },
  { key: "inventory", label: "Inventory", icon: Package },
  { key: "returns", label: "Returns", icon: RotateCcw },
  { key: "recommendations", label: "Recommendations", icon: ListChecks },
  { key: "approvals", label: "Approvals", icon: ShieldCheck },
  { key: "traces", label: "Execution Traces", icon: Activity },
  { key: "impact", label: "Business Impact", icon: TrendingUp },
  { key: "architecture", label: "Architecture", icon: GitBranch }
];

const profiles = [
  { name: "Inventory Agent", detail: "Detects stockout risk and excess inventory", icon: Package },
  { name: "Returns Agent", detail: "Identifies abnormal return rates and refund exposure", icon: RotateCcw },
  { name: "Revenue Agent", detail: "Calculates SKU contribution and revenue leakage", icon: DollarSign },
  { name: "Support Agent", detail: "Finds returns friction and policy improvement opportunities", icon: Command },
  { name: "Risk Agent", detail: "Connects operational exposure across commerce datasets", icon: ShieldCheck }
];

type Audit = AuditResult;
type Decision = ApprovalStatus;
type Workspace = { audit: Audit | null; decisions: Record<string, Decision> };
const initial: Workspace = { audit: null, decisions: {} };
const key = "commerceos-workspace-v1";
const updateEvent = "commerceos-workspace-update";
let cachedValue: string | null | undefined;
let cachedWorkspace = initial;

function readWorkspace() {
  try {
    const value = localStorage.getItem(key);
    if (cachedValue !== value) {
      cachedWorkspace = value ? JSON.parse(value) as Workspace : initial;
      cachedValue = value;
    }
  } catch {
    return cachedWorkspace;
  }
  return cachedWorkspace;
}

function saveWorkspace(workspace: Workspace) {
  try {
    cachedValue = JSON.stringify(workspace);
    localStorage.setItem(key, cachedValue);
  } catch {
    // Retain an in-memory snapshot if browser storage is unavailable.
  }
  cachedWorkspace = workspace;
  window.dispatchEvent(new Event(updateEvent));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(updateEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(updateEvent, onChange);
  };
}

function sectionUrl(section: string) {
  return section === "overview" ? "/dashboard" : `/dashboard/${section}`;
}

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const money = (value: number) => currency.format(value);
const duration = (value: number) => value < 1 ? "<1 ms" : `${value.toFixed(1)} ms`;
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

export function CommandCenter({ section, snapshotMetrics, inventory, returns }: {
  section: string;
  snapshotMetrics: CommerceMetrics;
  inventory: (string | number)[][];
  returns: (string | number)[][];
}) {
  const { audit, decisions } = useSyncExternalStore(subscribe, readWorkspace, () => initial);
  const [executions, setExecutions] = useState<AgentExecution[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const pending = Object.values(decisions).filter((decision) => decision === "pending").length;
  const metrics = { ...snapshotMetrics, pendingApprovals: pending, agentActivity: audit?.executions.length ?? 0 };
  const title = nav.find((item) => item.key === section)?.label ?? "Overview";

  async function launchAudit() {
    if (running) return;
    setRunning(true);
    setError("");
    try {
      setExecutions([]);
      const result = await requestAudit((entry) => setExecutions((previous) => [...previous, entry]));
      saveWorkspace({
        audit: result,
        decisions: Object.fromEntries(result.recommendations.filter((item) => item.requiresApproval).map((item) => [item.id, "pending"]))
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The audit could not complete.");
    } finally {
      setRunning(false);
    }
  }

  const runButton = <button className={css.primary} onClick={launchAudit} disabled={running}><Play size={15} fill="currentColor" />{running ? "Running audit…" : "Run AI Operations Audit"}</button>;
  const hero = (headline: string, description: string, action?: React.ReactNode) => (
    <div className={css.hero}><div><h1>{headline}</h1><p>{description}</p></div>{action}</div>
  );

  return (
    <div className={css.app}>
      <aside className={`${css.sidebar} ${menu ? css.sidebarOpen : ""}`}>
        <Link className={css.brand} href="/"><span className={css.logo}><Layers3 size={19} /></span><span>CommerceOS <strong>AI</strong><small>Operations command center</small></span></Link>
        <div className={css.workspace}><span className={css.workspaceIcon}><Boxes size={16} /></span><div>Commerce Workspace<small>Shopify brand sandbox</small></div></div>
        <nav aria-label="Workspace navigation">
          {nav.map(({ key: item, label, icon: Icon }, index) => (
            <div key={item}>
              {[0, 3, 7].includes(index) && <p className={css.group}>{index === 0 ? "WORKSPACE" : index === 3 ? "OPERATIONS" : "INTELLIGENCE"}</p>}
              <Link href={sectionUrl(item)} aria-current={item === section ? "page" : undefined} onClick={() => setMenu(false)} className={item === section ? css.active : ""}>
                <Icon size={17} />{label}{item === "approvals" && pending > 0 && <span className={css.navCount}>{pending}</span>}
              </Link>
            </div>
          ))}
        </nav>
        <Link className={css.back} href="/"><ArrowLeft size={15} /> Back to product site</Link>
      </aside>
      {menu && <button className={css.scrim} aria-label="Close navigation" onClick={() => setMenu(false)} />}
      <div className={css.body}>
        <header className={css.topbar}>
          <div><button className={css.menu} aria-label={menu ? "Close navigation" : "Open navigation"} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={20} /> : <Menu size={20} />}</button><span className={css.crumb}>Workspace <span>/</span></span> <strong>{title}</strong></div>
          <span className={css.sandbox}><FlaskConical size={14} /> Sandbox <span>/</span> Synthetic Data</span>
        </header>
        <main className={css.content} id="workspace-content">
          {error && <p className={css.error} role="alert"><CircleAlert size={17} />{error}</p>}
          <div className={css.sr} role="status">{running ? "Audit is running" : audit ? "Audit complete" : ""}</div>
          {section === "overview" && <>
            <div className={css.kicker}><span /> EXECUTIVE WORKSPACE</div>
            {hero("Operations Overview", "Identify revenue risk, margin leakage, and the decisions that need your attention.", runButton)}
            <div className={css.period}><Clock3 size={14} /> November 2026 snapshot <span>·</span> USD</div>
            <div className={css.metrics}>
              {[
                { label: "Monthly revenue", value: money(metrics.monthlyRevenue), caption: "Net sales for the snapshot", icon: DollarSign, tone: "green" },
                { label: "Revenue at risk", value: money(metrics.revenueAtRisk), caption: "Estimated stockout exposure", icon: CircleAlert, tone: "red" },
                { label: "Inventory exposure", value: money(metrics.inventoryExposure), caption: "Cost of excess units", icon: Package, tone: "amber" },
                { label: "Return rate", value: pct(metrics.returnRate), caption: "Returned units / sold units", icon: RotateCcw, tone: "amber" },
                { label: "Recoverable margin", value: money(metrics.recoverableMargin), caption: "Estimated monthly opportunity", icon: TrendingUp, tone: "green" },
                { label: "Pending approvals", value: String(metrics.pendingApprovals), caption: "Decisions awaiting review", icon: ShieldCheck, tone: "neutral" }
              ].map(({ label, value, caption, icon: Icon, tone }) => (
                <article className={css.metric} key={label}><div><span>{label}</span><Icon size={17} data-tone={tone} /></div><strong>{value}</strong><p>{caption}</p></article>
              ))}
            </div>
            <div className={css.overviewGrid}>
              <article className={css.panel}>
                <div className={css.panelHeading}><div><h2>Revenue trend</h2><p>Net revenue by month · June–November 2026</p></div><span className={css.chip}>6-month view</span></div>
                <RevenueChart trend={metrics.revenueTrend} />
              </article>
              <article className={css.panel}>
                <div className={css.panelHeading}><div><h2>Agent activity</h2><p>{audit ? `${metrics.agentActivity} executions in the latest audit` : "Five agents available for your next audit"}</p></div><span className={css.liveDot} /></div>
                <div className={css.agentRows}>{profiles.map(({ name, icon: Icon }) => {
                  const execution = audit?.executions.find((entry) => entry.agent === name);
                  return <div key={name}><span className={css.agentIcon}><Icon size={15} /></span><span>{name}</span><small data-tone={execution?.status === "failed" ? "red" : "green"}>{execution?.status ?? "Ready"}</small></div>;
                })}</div>
                <Link className={css.textLink} href="/dashboard/agents">View agents <ArrowRight size={14} /></Link>
              </article>
            </div>
            <article className={`${css.panel} ${css.auditBanner}`}><span className={css.logo}><ScanLine size={19} /></span><div><h2>{audit ? "Latest operations audit" : "Operations audit"}</h2><p>{audit ? `${audit.recommendations.length} recommendations · ${money(audit.estimatedMonthlyImpact)} estimated monthly impact` : "Run an audit to see prioritized findings and evidence across your commerce data."}</p></div><Link className={css.secondary} href="/dashboard/audit">Open audit <ArrowUpRight size={15} /></Link></article>
          </>}
          {section === "agents" && <>
            {hero("AI Agents", "Five specialists analyze the same commerce snapshot using independent business rules.", runButton)}
            <div className={css.cardGrid}>{profiles.map(({ name, detail, icon: Icon }) => {
              const execution = audit?.executions.find((entry) => entry.agent === name);
              return <article className={css.panel} key={name}><span className={css.agentIcon}><Icon size={18} /></span><h2>{name}</h2><p>{detail}</p><div className={css.detailLine}><span className={css.chip}>{execution?.status ?? "Ready"}</span>{execution && <span>{duration(execution.durationMs)}</span>}</div></article>;
            })}</div>
          </>}
          {section === "audit" && <>
            {hero("Operations Audit", "Analyze inventory, returns, advertising, and operating costs in a single run.", runButton)}
            <article className={css.panel}>
              <div className={css.panelHeading}><div><h2>Agent execution</h2><p>{running ? "Executing the audit on the server…" : audit ? `${duration(audit.durationMs)} · ${audit.mode === "llm-assisted" ? "LLM-assisted" : "Deterministic rules"}` : "Run an audit to see recorded outcomes for each agent."}</p></div><span className={css.chip}>{running ? "Running" : audit ? "Complete" : "Ready"}</span></div>
              <div className={css.agentRows}>{profiles.map(({ name, icon: Icon }) => {
                const execution = (running ? executions : audit?.executions)?.find((entry) => entry.agent === name);
                return <div key={name}><span className={css.agentIcon}><Icon size={15} /></span><span>{name}</span><small>{execution ? `${execution.status} · ${duration(execution.durationMs)}` : running ? "Awaiting result" : "Waiting for audit"}</small></div>;
              })}</div>
            </article>
            {audit && !running && <article className={`${css.panel} ${css.auditBanner}`}><span className={css.logo}><TrendingUp size={18} /></span><div><h2>{money(audit.estimatedMonthlyImpact)} estimated monthly impact</h2><p>{audit.recommendations.length} prioritized recommendations · {pending} approvals pending</p></div><Link className={css.secondary} href="/dashboard/traces">View traces <ArrowRight size={15} /></Link></article>}
            {audit?.summary && !running && <article className={`${css.panel} ${css.auditBanner}`}><div><h2>LLM-assisted summary</h2><p>{audit.summary}</p></div></article>}
            {audit && !running && <Findings audit={audit} />}
          </>}
          {section === "inventory" && <>
            {hero("Inventory", "Track on-hand stock, replenishment, and demand by SKU.")}
            <DataTable headers={["Product", "SKU", "On hand", "Daily demand", "Days of cover", "Inbound"]} rows={inventory} />
          </>}
          {section === "returns" && <>
            {hero("Returns", "Review refund exposure and returned units for the November snapshot.")}
            <DataTable headers={["Product", "SKU", "Sold units", "Returned units", "Return rate", "Refund amount"]} rows={returns} />
          </>}
          {section === "recommendations" && <>
            {hero("Recommendations", "Review prioritized actions, evidence, and estimated business impact.", runButton)}
            {audit ? <Findings audit={audit} /> : <Empty icon={ListChecks} title="No recommendations yet" detail="Run an audit to identify operational opportunities." />}
          </>}
          {section === "approvals" && <>
            {hero("Approvals", "Record sandbox decisions on recommendations that require human judgment. Decisions do not execute actions.")}
            {audit && Object.keys(decisions).length > 0 ? <div className={css.stack}>{audit.recommendations.filter((finding) => decisions[finding.id]).map((finding) => {
              const state = decisions[finding.id];
              function decide(next: "approved" | "rejected") {
                const latest = readWorkspace();
                if (latest.audit?.id !== audit?.id || latest.decisions[finding.id] !== "pending") return;
                saveWorkspace({ ...latest, decisions: { ...latest.decisions, [finding.id]: decideApproval({ status: "pending" }, next).status } });
              }
              return <article className={css.panel} key={finding.id}><div className={css.panelHeading}><div><h2>{finding.title}</h2><p>{finding.agent}</p></div><span className={css.chip} data-tone={state === "rejected" ? "red" : state === "approved" ? "green" : "amber"}>{state}</span></div><p>{finding.description}</p>{state === "pending" && <div className={css.actions}><button className={css.primary} onClick={() => decide("approved")}><Check size={15} /> Approve</button><button className={css.secondary} onClick={() => decide("rejected")}><X size={15} /> Reject</button></div>}</article>;
            })}</div> : <Empty icon={ShieldCheck} title="No approvals to review" detail="Recommendations requiring a human decision will appear after an audit." />}
          </>}
          {section === "traces" && <>
            {hero("Execution Traces", "Inspect the inputs, durations, evidence, and errors recorded during the latest audit.", runButton)}
            {audit ? <div className={css.stack}>{audit.executions.map((entry) => <article className={css.panel} key={entry.agent}>
              <div className={css.panelHeading}><div><h2>{entry.agent}</h2><p>{duration(entry.durationMs)} · {entry.recommendations.length} recommendations</p></div><span className={css.chip} data-tone={entry.status === "failed" ? "red" : "green"}>{entry.status}</span></div>
              {entry.error && <p className={css.error}>{entry.error}</p>}
              <div className={css.agentRows}>{entry.toolCalls.map((call, index) => <div key={`${call.name}-${index}`}><span className={css.agentIcon}><Workflow size={15} /></span><span><strong>{call.name}</strong><br /><small>{call.error ?? call.detail}</small></span><small>{call.status} · {duration(call.durationMs)}</small></div>)}</div>
              {entry.recommendations.map((item) => <div key={item.id} className={css.evidence}><strong>{item.title}</strong><ul>{item.evidence.map((fact) => <li key={fact}>{fact}</li>)}</ul></div>)}
            </article>)}{audit.providerCall && <article className={css.panel}><h2>Optional summary provider</h2><p>{audit.providerCall.status} · {duration(audit.providerCall.durationMs)} · {audit.providerCall.error ?? audit.providerCall.detail}</p></article>}</div> : <Empty icon={Activity} title="No execution traces yet" detail="Run an audit to capture agent and tool activity." />}
          </>}
          {section === "impact" && <BusinessImpact revenueAtRisk={metrics.revenueAtRisk} />}
          {section === "architecture" && <Architecture />}
        </main>
      </div>
    </div>
  );
}

function RevenueChart({ trend }: { trend: CommerceMetrics["revenueTrend"] }) {
  return <figure className={css.chart} aria-label="Net revenue trend">
    <ResponsiveContainer width="100%" height={230} minWidth={0}>
      <AreaChart data={trend} margin={{ top: 12, right: 12, bottom: 0, left: 3 }}>
        <defs><linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#44d9a0" stopOpacity={0.27} /><stop offset="100%" stopColor="#44d9a0" stopOpacity={0.01} /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#2b3038" strokeDasharray="4 4" />
        <XAxis dataKey="month" tickFormatter={(month: string) => new Date(month + "-02").toLocaleString("en-US", { month: "short", timeZone: "UTC" })} axisLine={false} tickLine={false} tick={{ fill: "#a4adbb", fontSize: 11 }} tickMargin={12} minTickGap={24} />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: "#a4adbb", fontSize: 11 }} tickFormatter={(value) => `$${value / 1000}k`} />
        <Tooltip formatter={(value) => [money(Number(value)), "Net revenue"]} contentStyle={{ background: "#15181d", border: "1px solid #343a44", borderRadius: 8 }} />
        <Area dataKey="revenue" stroke="#53e4ab" strokeWidth={2} fill="url(#revenue-fill)" type="monotone" isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </figure>;
}

function Findings({ audit }: { audit: Audit }) {
  if (audit.recommendations.length === 0) return <Empty icon={CircleCheck} title="No findings in this audit" detail="Review execution traces for details on the checks that ran." />;
  return <div className={css.stack}>{audit.recommendations.map((finding) => (
    <article className={css.panel} key={finding.id}>
      <div className={css.panelHeading}><div><h2>{finding.title}</h2><p>{finding.agent}</p></div><span data-tone={finding.severity === "critical" ? "red" : "amber"} className={css.chip}>{finding.severity}</span></div>
      <p>{finding.description}</p>
      <ul className={css.evidence}>{finding.evidence.map((fact) => <li key={fact}>{fact}</li>)}</ul>
      <div className={css.detailLine}><span data-tone="green"><ArrowDownRight size={15} /> {money(finding.impact)} monthly estimate</span>{finding.requiresApproval && <Link className={css.textLink} href="/dashboard/approvals">Review approval <ArrowRight size={14} /></Link>}</div>
    </article>
  ))}</div>;
}

function DataTable({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  return <div className={css.tableWrap}><table><thead><tr>{headers.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((value, column) => column === 0 ? <th scope="row" key={column}>{value}</th> : <td key={column}>{value}</td>)}</tr>)}</tbody></table></div>;
}

function Empty({ icon: Icon, title, detail }: { icon: typeof Sparkles; title: string; detail: string }) {
  return <div className={css.empty}><span className={css.agentIcon}><Icon size={21} /></span><h2>{title}</h2><p>{detail}</p></div>;
}
