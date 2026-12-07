import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { dataset, getMetrics } from "../src/lib/commerce";
import { approvalOutput, recommendationOutput } from "../src/mcp/contracts";
import { createCommerceMcpServer } from "../src/mcp/server";

describe("CommerceOS MCP", () => {
  let client: Client;
  let server: ReturnType<typeof createCommerceMcpServer>;

  beforeEach(async () => {
    client = new Client({ name: "vitest", version: "1.0.0" });
    server = createCommerceMcpServer();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
  });

  afterEach(async () => {
    await client.close();
    await server.close();
  });

  it("advertises all seven tools with output schemas", async () => {
    const result = await client.listTools();
    expect(result.tools.map((tool) => tool.name).sort()).toEqual([
      "create_recommendation", "get_inventory", "get_orders", "get_returns",
      "get_revenue_metrics", "request_human_approval", "search_store_policies",
    ]);
    expect(result.tools.every((tool) => tool.outputSchema)).toBe(true);
  });

  it("filters data and calculates the published metrics from the dataset", async () => {
    const product = dataset.products[0];
    const inventory = await client.callTool({
      name: "get_inventory",
      arguments: { sku: product.sku.toLowerCase(), limit: 1 },
    });
    expect(inventory.structuredContent).toMatchObject({ inventory: [{ sku: product.sku }], total: 1 });

    const order = dataset.orders[0];
    const month = order.date.slice(0, 7);
    const orders = await client.callTool({ name: "get_orders", arguments: { month, sku: order.sku, limit: 1 } });
    expect(orders.structuredContent).toMatchObject({
      orders: [{ sku: order.sku }],
      total: dataset.orders.filter((row) => row.sku === order.sku && row.date.startsWith(month)).length,
    });
    const metrics = await client.callTool({ name: "get_revenue_metrics", arguments: {} });
    expect(metrics.structuredContent).toEqual({ metrics: getMetrics(), currency: "USD" });
  });

  it("reports invalid inputs and missing recommendation references", async () => {
    const invalid = await client.callTool({ name: "get_orders", arguments: { month: "2026-13", limit: 251 } });
    expect(invalid.isError).toBe(true);
    const missing = await client.callTool({
      name: "request_human_approval",
      arguments: {
        recommendationId: "00000000-0000-4000-8000-000000000000",
        action: "refund_review",
        reason: "Operator review is needed",
      },
    });
    expect(missing.isError).toBe(true);
    expect(missing.content).toEqual(expect.arrayContaining([
      expect.objectContaining({ text: expect.stringContaining("does not exist") }),
    ]));
  });

  it("queries actual return records and store policies", async () => {
    const returned = dataset.returns[0];
    const returns = await client.callTool({
      name: "get_returns",
      arguments: { month: returned.date.slice(0, 7), sku: returned.sku, limit: 1 },
    });
    expect(returns.structuredContent).toMatchObject({ returns: [{ id: returned.id }] });

    const policies = await client.callTool({
      name: "search_store_policies",
      arguments: { query: "ReTuRnS refunds", limit: 1 },
    });
    expect(policies.structuredContent).toMatchObject({
      policies: [{ id: "POL-RET" }],
      total: 1,
    });
  });

  it("records a recommendation and returns the same pending approval for a repeated request", async () => {
    const response = await client.callTool({
      name: "create_recommendation",
      arguments: {
        title: "Review return policy",
        rationale: "The operations owner should inspect exceptions in the reporting period.",
        evidence: ["Returns were recorded in the synthetic ledger."],
        estimatedImpact: 42000,
      },
    });
    const { recommendation } = recommendationOutput.parse(response.structuredContent);
    const request = {
      name: "request_human_approval",
      arguments: {
        recommendationId: recommendation.id,
        action: "refund_review",
        reason: "Operator review is needed",
      },
    };
    const first = approvalOutput.parse((await client.callTool(request)).structuredContent);
    const retry = approvalOutput.parse((await client.callTool(request)).structuredContent);
    expect(first.approval.status).toBe("pending");
    expect(retry).toEqual(first);
    const metrics = await client.callTool({ name: "get_revenue_metrics", arguments: {} });
    expect(metrics.structuredContent).toMatchObject({ metrics: { pendingApprovals: 1 } });
  });
});
