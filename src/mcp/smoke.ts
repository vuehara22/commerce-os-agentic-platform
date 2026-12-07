import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  approvalOutput, inventoryOutput, metricsOutput, ordersOutput, policiesOutput,
  recommendationOutput, returnsOutput,
} from "./contracts";

async function main() {
  const client = new Client({ name: "commerce-os-smoke", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["--import", "tsx", "src/mcp/stdio.ts"],
    stderr: "inherit",
  });

  try {
    await client.connect(transport);
    const tools = await client.listTools();
    assert.equal(tools.tools.length, 7);

    async function call(name: string, args: Record<string, unknown> = {}) {
      const result = await client.callTool({ name, arguments: args });
      assert.equal(Boolean(result.isError), false, JSON.stringify(result.content));
      console.log(`Verified ${name}`);
      return result.structuredContent;
    }

    const inventory = inventoryOutput.parse(await call("get_inventory", { limit: 1 }));
    assert.equal(inventory.inventory.length, 1);
    const sku = inventory.inventory[0].sku;

    const orders = ordersOutput.parse(await call("get_orders", { sku, limit: 1 }));
    assert.ok(orders.orders.every((row) => row.sku === sku));
    returnsOutput.parse(await call("get_returns", { limit: 1 }));
    const metrics = metricsOutput.parse(await call("get_revenue_metrics"));
    assert.ok(metrics.metrics.monthlyRevenue > 0);
    policiesOutput.parse(await call("search_store_policies", { query: "return" }));

    const { recommendation } = recommendationOutput.parse(await call("create_recommendation", {
      title: "Review inventory availability",
      rationale: "Verify supplier lead times before changing acquisition spend.",
      evidence: [`Inventory is tracked for ${sku}.`],
      estimatedImpact: 100,
    }));
    const { approval } = approvalOutput.parse(await call("request_human_approval", {
      recommendationId: recommendation.id,
      action: "ad_budget_change",
      reason: "An operator must review potential acquisition changes.",
    }));
    assert.equal(approval.status, "pending");
    console.log("CommerceOS AI MCP smoke test passed.");
  } finally {
    await client.close();
  }
}

main().catch((error: unknown) => {
  console.error("CommerceOS AI MCP smoke test failed.", error);
  process.exitCode = 1;
});
