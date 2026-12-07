import { z } from "zod";
import {
  addDays,
  dataset,
  daysBetween,
  dollars,
  type CommerceDataset,
  type Product,
} from "./commerce-data";

export * from "./commerce-data";

export const agentNames = ["Inventory Agent", "Returns Agent", "Revenue Agent", "Support Agent", "Risk Agent"] as const;
export type AgentName = (typeof agentNames)[number];
export type Severity = "critical" | "high" | "medium";

export interface Recommendation {
  id: string;
  agent: AgentName;
  title: string;
  description: string;
  severity: Severity;
  impact: number;
  evidence: string[];
  requiresApproval: boolean;
}

export interface ToolCall {
  name: string;
  status: "completed" | "failed";
  durationMs: number;
  detail: string;
  error?: string;
}

export interface AgentExecution {
  agent: AgentName;
  status: "completed" | "failed";
  durationMs: number;
  toolCalls: ToolCall[];
  recommendations: Recommendation[];
  error?: string;
}

export interface AuditResult {
  id: string;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  mode: "deterministic" | "llm-assisted";
  executions: AgentExecution[];
  recommendations: Recommendation[];
  estimatedMonthlyImpact: number;
  summary?: string;
  providerCall?: ToolCall;
}

export const metricsSchema = z.object({
  monthlyRevenue: z.number(),
  revenueAtRisk: z.number().nonnegative(),
  inventoryExposure: z.number().nonnegative(),
  returnRate: z.number().nonnegative(),
  recoverableMargin: z.number().nonnegative(),
  pendingApprovals: z.number().int().nonnegative(),
  agentActivity: z.number().int().nonnegative(),
  revenueTrend: z.array(z.object({ month: z.string(), revenue: z.number() })),
});

export type CommerceMetrics = z.infer<typeof metricsSchema>;

type Collections = Pick<CommerceDataset, "products" | "orders" | "returns" | "adSpend" | "operatingCosts" | "policies">;
type CollectionName = keyof Collections;
type Read = <Key extends CollectionName>(collection: Key) => Collections[Key];
type Analyze = (read: Read, asOf: string) => Recommendation[];

const collectionLabels: Record<CollectionName, string> = {
  products: "read_inventory_snapshot",
  orders: "read_order_lines",
  returns: "read_return_events",
  adSpend: "read_paid_media_spend",
  operatingCosts: "read_operating_costs",
  policies: "read_store_policies",
};

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const sum = <T>(values: T[], amount: (value: T) => number) => values.reduce((total, value) => total + amount(value), 0);
const distinct = <T>(values: T[]) => [...new Set(values)];
const inMonth = (date: string, month: string) => date.startsWith(month);
const monthAt = (asOf: string, offset = 0) => {
  const date = new Date(`${asOf.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
};

function stockout(product: Product, asOf: string) {
  let available = product.onHand;
  let lostUnits = 0;
  let shortDays = 0;
  const arrival = product.inboundDate ? daysBetween(asOf, product.inboundDate) : 0;
  for (let day = 1; day <= 30; day++) {
    if (day === arrival) available += product.inbound;
    const shortage = Math.max(0, product.dailyDemand - available);
    lostUnits += shortage;
    shortDays += Number(shortage > 0);
    available = Math.max(0, available - product.dailyDemand);
  }
  return { lostUnits, shortDays };
}

const excessUnits = (product: Product) => Math.max(0, product.onHand - product.dailyDemand * 60);

const analyzeInventory: Analyze = (read, asOf) => {
  const products = read("products");
  const monthlyAdSpend = read("adSpend").filter((row) => inMonth(row.date, monthAt(asOf)) && row.date <= asOf);
  return products.flatMap((product): Recommendation[] => {
    const { lostUnits, shortDays } = stockout(product, asOf);
    const daysOfCover = product.dailyDemand ? product.onHand / product.dailyDemand : Infinity;
    const ads = sum(monthlyAdSpend.filter((row) => row.sku === product.sku), (row) => row.spend);
    const results: Recommendation[] = [];
    if (daysOfCover < 10 && shortDays > 0) {
      const projectedWaste = dollars(ads * shortDays / 30);
      results.push({
        id: `inventory-stockout-${product.sku}`,
        agent: "Inventory Agent",
        title: ads > 0 ? `Redirect spend before ${product.title} stocks out` : `Close the inbound gap for ${product.title}`,
        description: "Confirm the inbound date, then review whether to redirect SKU-level campaigns and adjust replenishment timing.",
        severity: daysOfCover < 5 ? "critical" : "high",
        impact: projectedWaste,
        evidence: [
          `${product.sku} has ${daysOfCover.toFixed(1)} days of on-hand coverage at ${product.dailyDemand} units per day.`,
          `${shortDays} of the next 30 days are projected to be short, exposing ${money.format(lostUnits * product.price)} at catalog price.`,
          `Recent monthly media spend was ${money.format(ads)}. The impact estimate applies that daily rate to projected shortage days.`,
          product.inboundDate ? `${product.inbound.toLocaleString("en-US")} units are due ${product.inboundDate}.` : "No inbound receipt is recorded.",
        ],
        requiresApproval: true,
      });
    }
    const excess = excessUnits(product);
    if (excess * product.unitCost >= 5_000) {
      results.push({
        id: `inventory-excess-${product.sku}`,
        agent: "Inventory Agent",
        title: `Review excess coverage for ${product.title}`,
        description: "Review purchasing commitments and options to rebalance stock across channels.",
        severity: "medium",
        impact: 0,
        evidence: [
          `${excess.toLocaleString("en-US")} units exceed the 60-day coverage policy.`,
          `${money.format(excess * product.unitCost)} of inventory cost is tied up above the threshold.`,
        ],
        requiresApproval: true,
      });
    }
    return results;
  });
};

function matureCohort(
  orders: CommerceDataset["orders"],
  returns: CommerceDataset["returns"],
  month: string,
  asOf: string,
) {
  const cohortOrders = orders.filter((row) => inMonth(row.date, month) && addDays(row.date, 14) <= asOf);
  const dates = new Map(cohortOrders.map((row) => [row.id, row.date]));
  const cohortReturns = returns.filter((row) => {
    const orderDate = dates.get(row.orderId);
    return orderDate !== undefined && row.date >= orderDate && row.date <= addDays(orderDate, 14);
  });
  const sold = sum(cohortOrders, (row) => row.quantity);
  const returned = sum(cohortReturns, (row) => row.quantity);
  return { sold, returned, rate: sold ? returned / sold : 0, rows: cohortReturns };
}

const analyzeReturns: Analyze = (read, asOf) => {
  const products = read("products");
  const orders = read("orders");
  const returns = read("returns");
  return products.flatMap((product): Recommendation[] => {
    const skuOrders = orders.filter((row) => row.sku === product.sku);
    const skuReturns = returns.filter((row) => row.sku === product.sku);
    const current = matureCohort(skuOrders, skuReturns, monthAt(asOf), asOf);
    const prior = matureCohort(skuOrders, skuReturns, monthAt(asOf, -1), asOf);
    if (current.sold < 60 || prior.sold < 60 || current.rate < Math.max(prior.rate * 1.75, prior.rate + 0.05)) return [];
    const reasons = distinct(current.rows.map((row) => row.reason))
      .map((reason) => ({ reason, units: sum(current.rows.filter((row) => row.reason === reason), (row) => row.quantity) }))
      .sort((left, right) => right.units - left.units);
    const excessUnits = current.returned - prior.rate * current.sold;
    const avgRefund = sum(current.rows, (row) => row.refundAmount) / current.returned;
    return [{
      id: `returns-anomaly-${product.sku}`,
      agent: "Returns Agent",
      title: `Investigate elevated returns for ${product.title}`,
      description: "Sample the affected units and confirm the primary reason before changing merchandising or fulfillment procedures.",
      severity: "high",
      impact: dollars(excessUnits * avgRefund * 0.2),
      evidence: [
        `14-day return rate increased to ${percent.format(current.rate)} from ${percent.format(prior.rate)} in the prior month.`,
        `${current.returned} units returned from a matched cohort of ${current.sold} units sold.`,
        `Top reason: ${reasons[0].reason} (${reasons[0].units} units). Estimate assumes 20% of observed excess refunds could be prevented in a comparable month.`,
      ],
      requiresApproval: false,
    }];
  });
};

const analyzeRevenue: Analyze = (read, asOf) => {
  const products = read("products");
  const month = monthAt(asOf);
  const orders = read("orders").filter((row) => inMonth(row.date, month) && row.date <= asOf);
  const returns = read("returns").filter((row) => row.date <= asOf);
  const adSpend = read("adSpend").filter((row) => inMonth(row.date, month) && row.date <= asOf);
  return products.flatMap((product): Recommendation[] => {
    const lines = orders.filter((row) => row.sku === product.sku);
    const merchandiseRevenue = sum(lines, (row) => row.grossRevenue - row.discount);
    if (merchandiseRevenue < 10_000) return [];
    const orderIds = new Set(lines.map((row) => row.id));
    const refunds = sum(returns.filter((row) => orderIds.has(row.orderId)), (row) => row.refundAmount);
    const productCosts = sum(lines, (row) => row.fulfillmentCost + row.quantity * product.unitCost);
    const ads = sum(adSpend.filter((row) => row.sku === product.sku), (row) => row.spend);
    const contribution = merchandiseRevenue - refunds - productCosts - ads;
    if (contribution >= 0) return [];
    const pricingDeficit = Math.max(productCosts - merchandiseRevenue, 0);
    return [{
      id: `revenue-negative-margin-${product.sku}`,
      agent: "Revenue Agent",
      title: `Correct negative contribution on ${product.title}`,
      description: "Review discount depth, fulfillment cost and unit economics before approving a price or promotion change.",
      severity: "high",
      impact: dollars(pricingDeficit * 0.5),
      evidence: [
        `${money.format(merchandiseRevenue)} in merchandise revenue after discounts, before ${money.format(refunds)} in refunds.`,
        `${money.format(productCosts)} in product and fulfillment costs, plus ${money.format(ads)} in paid media.`,
        `Estimated contribution is ${money.format(contribution)}. Impact assumes recovery of 50% of the pre-refund deficit excluding advertising.`,
      ],
      requiresApproval: true,
    }];
  });
};

const analyzeSupport: Analyze = (read, asOf) => {
  const returns = read("returns")
    .filter((row) => row.date <= asOf && row.date >= addDays(asOf, -29))
    .filter((row) => row.reason.endsWith("defect"));
  const returnPolicy = read("policies").find((row) => row.id === "POL-RET");
  return distinct(returns.map((row) => row.reason)).flatMap((reason): Recommendation[] => {
    const affected = returns.filter((row) => row.reason === reason);
    if (affected.length < 10) return [];
    return [{
      id: `support-${reason.toLowerCase().replaceAll(" ", "-")}`,
      agent: "Support Agent",
      title: "Standardize defect triage",
      description: "Draft an internal triage checklist for affected orders. Route refund decisions to an operations manager and record inspection evidence.",
      severity: "medium",
      impact: 0,
      evidence: [
        `${affected.length} return records in the last 30 days cite ${reason.toLowerCase()}.`,
        `Affected SKUs: ${distinct(affected.map((row) => row.sku)).join(", ")}.`,
        returnPolicy?.body ?? "The return policy could not be located in the snapshot.",
      ],
      requiresApproval: false,
    }];
  });
};

const analyzeRisk: Analyze = (read, asOf) => {
  const duplicateCharges = read("operatingCosts").filter((row) =>
    inMonth(row.date, monthAt(asOf)) && row.date <= asOf && row.kind === "Duplicate fulfillment charge"
  );
  const policy = read("policies").find((row) => row.id === "POL-COST");
  const charges = sum(duplicateCharges, (row) => row.amount);
  if (charges < 500) return [];
  return [{
    id: "risk-duplicate-fulfillment-charges",
    agent: "Risk Agent",
    title: "Reconcile duplicate fulfillment charges",
    description: "Match flagged fulfillment charges against vendor invoices and submit the evidence to Finance for review.",
    severity: "high",
    impact: dollars(charges * 0.75),
    evidence: [
      `${duplicateCharges.length} flagged billing rows total ${money.format(charges)} in the current reporting month.`,
      `Affected SKUs: ${distinct(duplicateCharges.map((row) => row.sku)).join(", ")}.`,
      "The recoverable charge estimate assumes 75% of flagged rows are confirmed and credited.",
      ...(policy ? [policy.body] : []),
    ],
    requiresApproval: true,
  }];
};

const agents: Record<AgentName, Analyze> = {
  "Inventory Agent": analyzeInventory,
  "Returns Agent": analyzeReturns,
  "Revenue Agent": analyzeRevenue,
  "Support Agent": analyzeSupport,
  "Risk Agent": analyzeRisk,
};

function monthlyRevenue(data: CommerceDataset, month: string) {
  const orders = data.orders.filter((row) => inMonth(row.date, month) && row.date <= data.asOf);
  const orderIds = new Set(orders.map((row) => row.id));
  const refunds = data.returns.filter((row) => orderIds.has(row.orderId) && row.date <= data.asOf);
  return {
    revenue: dollars(sum(orders, (row) => row.grossRevenue - row.discount) - sum(refunds, (row) => row.refundAmount)),
    sold: sum(orders, (row) => row.quantity),
    returned: sum(refunds, (row) => row.quantity),
  };
}

export function getMetrics(
  data: CommerceDataset = dataset,
  workflow: { pendingApprovals?: number; agentActivity?: number } = {},
): CommerceMetrics {
  const month = monthlyRevenue(data, monthAt(data.asOf));
  const read: Read = (name) => data[name];
  const opportunities = agentNames.flatMap((agent) => agents[agent](read, data.asOf));
  const revenueTrend = Array.from({ length: 6 }, (_, index) => {
    const month = monthAt(data.asOf, index - 5);
    return { month, revenue: monthlyRevenue(data, month).revenue };
  });
  return {
    monthlyRevenue: month.revenue,
    revenueAtRisk: dollars(sum(data.products, (row) => stockout(row, data.asOf).lostUnits * row.price)),
    inventoryExposure: dollars(sum(data.products, (row) => excessUnits(row) * row.unitCost)),
    returnRate: month.sold ? month.returned / month.sold : 0,
    recoverableMargin: dollars(sum(opportunities, (row) => row.impact)),
    pendingApprovals: workflow.pendingApprovals ?? 0,
    agentActivity: workflow.agentActivity ?? 0,
    revenueTrend,
  };
}

export interface AuditSynopsisInput {
  asOf: string;
  recommendations: Recommendation[];
  estimatedMonthlyImpact: number;
}
export type AuditSummaryProvider = (input: AuditSynopsisInput) => Promise<string>;

interface AuditOptions {
  summaryProvider?: AuditSummaryProvider;
  readCollection?: Read;
  onExecution?: (execution: AgentExecution) => void;
}

const severityOrder: Record<Severity, number> = { critical: 0, high: 1, medium: 2 };

function executeAgent(agent: AgentName, source: Read, asOf: string): AgentExecution {
  const start = performance.now();
  const toolCalls: ToolCall[] = [];
  const read: Read = (collection) => {
    const name = collectionLabels[collection];
    const start = performance.now();
    try {
      const rows = source(collection);
      toolCalls.push({ name, status: "completed", durationMs: performance.now() - start, detail: `Read ${rows.length.toLocaleString("en-US")} records.` });
      return rows;
    } catch {
      const error = `Failed to read ${collection} from the synthetic snapshot.`;
      toolCalls.push({ name, status: "failed", durationMs: performance.now() - start, detail: "No records returned.", error });
      throw new Error(error);
    }
  };

  try {
    const recommendations = agents[agent](read, asOf);
    return { agent, status: "completed", durationMs: performance.now() - start, toolCalls, recommendations };
  } catch {
    const error = toolCalls.find((call) => call.status === "failed")?.error ?? "The analysis could not be completed.";
    return { agent, status: "failed", durationMs: performance.now() - start, toolCalls, recommendations: [], error };
  }
}

export async function runAudit(data: CommerceDataset = dataset, options: AuditOptions = {}): Promise<AuditResult> {
  const start = performance.now();
  const startedAt = new Date().toISOString();
  const read: Read = options.readCollection ?? ((collection) => data[collection]);
  const executions = agentNames.map((agent) => {
    const execution = executeAgent(agent, read, data.asOf);
    options.onExecution?.(execution);
    return execution;
  });
  const recommendations = executions.flatMap((entry) => entry.recommendations).sort(
    (left, right) => severityOrder[left.severity] - severityOrder[right.severity] || right.impact - left.impact,
  );
  const estimatedMonthlyImpact = dollars(sum(recommendations, (row) => row.impact));
  let summary: string | undefined;
  let providerCall: ToolCall | undefined;
  if (options.summaryProvider && recommendations.length > 0) {
    const started = performance.now();
    try {
      summary = (await options.summaryProvider({ asOf: data.asOf, recommendations, estimatedMonthlyImpact })).trim();
      if (!summary) throw new Error("The provider returned an empty summary.");
      providerCall = { name: "generate_audit_summary", status: "completed", durationMs: performance.now() - started, detail: "Generated a narrative from the deterministic audit findings." };
    } catch {
      summary = undefined;
      providerCall = { name: "generate_audit_summary", status: "failed", durationMs: performance.now() - started, detail: "Deterministic findings are available.", error: "The optional summary provider failed." };
    }
  }

  return {
    id: crypto.randomUUID(),
    startedAt,
    completedAt: new Date().toISOString(),
    durationMs: performance.now() - start,
    mode: summary ? "llm-assisted" : "deterministic",
    executions,
    recommendations,
    estimatedMonthlyImpact,
    ...(summary ? { summary } : {}),
    ...(providerCall ? { providerCall } : {}),
  };
}
