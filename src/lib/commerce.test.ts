import { describe, expect, it } from "vitest";
import {
  agentNames,
  dataset,
  getMetrics,
  metricsSchema,
  runAudit,
  type CommerceDataset,
} from "./commerce";

const fixture: CommerceDataset = {
  asOf: "2026-11-30",
  products: [
    { sku: "TEST-1", title: "Test Carry-On", price: 100, unitCost: 40, onHand: 1, inbound: 3, inboundDate: "2026-12-03", dailyDemand: 1 },
    { sku: "TEST-2", title: "Test Organizer", price: 50, unitCost: 20, onHand: 85, inbound: 0, inboundDate: null, dailyDemand: 1 },
  ],
  orders: [
    { id: "ORDER-10", date: "2026-10-31", sku: "TEST-1", quantity: 2, grossRevenue: 200, discount: 10, fulfillmentCost: 25 },
    { id: "ORDER-11", date: "2026-11-10", sku: "TEST-1", quantity: 3, grossRevenue: 300, discount: 20, fulfillmentCost: 30 },
  ],
  returns: [
    { id: "RETURN-10", orderId: "ORDER-10", date: "2026-11-01", sku: "TEST-1", quantity: 1, refundAmount: 95, reason: "Changed mind" },
    { id: "RETURN-11", orderId: "ORDER-11", date: "2026-11-13", sku: "TEST-1", quantity: 1, refundAmount: 90, reason: "Changed mind" },
  ],
  adSpend: [{ date: "2026-11-10", sku: "TEST-1", spend: 300 }],
  operatingCosts: [{ date: "2026-11-11", sku: "TEST-2", kind: "Duplicate fulfillment charge", amount: 800 }],
  policies: [],
};

describe("commerce metrics", () => {
  it("attributes refunds to order cohorts and forecasts the inbound stock gap", () => {
    const metrics = getMetrics(fixture, { pendingApprovals: 2, agentActivity: 5 });
    expect(metrics).toMatchObject({
      monthlyRevenue: 190,
      revenueAtRisk: 2600,
      inventoryExposure: 500,
      returnRate: 1 / 3,
      recoverableMargin: 860,
      pendingApprovals: 2,
      agentActivity: 5,
    });
    expect(metrics.revenueTrend.slice(-2)).toEqual([
      { month: "2026-10", revenue: 95 },
      { month: "2026-11", revenue: 190 },
    ]);
    expect(metricsSchema.safeParse(metrics).success).toBe(true);
  });

  it("produces finite metrics for an empty storefront", () => {
    const metrics = getMetrics({ ...fixture, products: [], orders: [], returns: [], adSpend: [], operatingCosts: [] });
    expect(metrics.monthlyRevenue).toBe(0);
    expect(metrics.returnRate).toBe(0);
    expect(metrics.recoverableMargin).toBe(0);
    expect(metricsSchema.safeParse(metrics).success).toBe(true);
  });
});

describe("audit orchestration", () => {
  it("executes all five agents and captures business findings with local tool traces", async () => {
    const observed: string[] = [];
    const audit = await runAudit(dataset, { onExecution: (execution) => observed.push(execution.agent) });
    expect(observed).toEqual(agentNames);
    expect(audit.mode).toBe("deterministic");
    expect(audit.providerCall).toBeUndefined();
    expect(audit.executions.every((entry) => entry.status === "completed" && entry.toolCalls.length > 0)).toBe(true);
    expect(audit.executions.flatMap((entry) => entry.toolCalls).every((call) => call.durationMs >= 0)).toBe(true);
    expect(audit.recommendations.map((option) => option.id)).toEqual(expect.arrayContaining([
      "inventory-stockout-TRV-01",
      "returns-anomaly-TRV-02",
      "revenue-negative-margin-ACC-02",
      "support-strap-stitching-defect",
      "risk-duplicate-fulfillment-charges",
    ]));
    expect(audit.recommendations[0].severity).toBe("critical");
    expect(audit.estimatedMonthlyImpact).toBe(getMetrics().recoverableMargin);
  });

  it("records a failed collection access and keeps unaffected results available", async () => {
    const audit = await runAudit(fixture, {
      readCollection: (collection) => {
        if (collection === "returns") throw new Error("Sensitive internal details");
        return fixture[collection];
      },
    });
    expect(audit.executions.find((entry) => entry.agent === "Returns Agent")).toMatchObject({
      status: "failed",
      error: "Failed to read returns from the synthetic snapshot.",
      toolCalls: expect.arrayContaining([expect.objectContaining({ name: "read_return_events", status: "failed" })]),
    });
    expect(audit.executions.find((entry) => entry.agent === "Inventory Agent")?.status).toBe("completed");
    expect(audit.estimatedMonthlyImpact).toBe(860);
    expect(JSON.stringify(audit)).not.toContain("Sensitive internal details");
  });

  it("changes mode only when the configured provider actually returns a summary", async () => {
    const assisted = await runAudit(fixture, { summaryProvider: async () => "Review projected inventory gaps." });
    expect(assisted.mode).toBe("llm-assisted");
    expect(assisted.summary).toBe("Review projected inventory gaps.");
    expect(assisted.providerCall?.status).toBe("completed");

    const fallback = await runAudit(fixture, { summaryProvider: async () => { throw new Error("Provider unavailable"); } });
    expect(fallback.mode).toBe("deterministic");
    expect(fallback.summary).toBeUndefined();
    expect(fallback.providerCall?.status).toBe("failed");
    expect(fallback.estimatedMonthlyImpact).toBe(assisted.estimatedMonthlyImpact);
  });
});
