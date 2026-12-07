import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { dataset, getMetrics } from "../lib/commerce";
import {
  approvalInput, approvalOutput, approvalRequestSchema, emptyInput, inventoryInput,
  inventoryOutput, metricsOutput, ordersOutput, policiesInput, policiesOutput,
  recommendationInput, recommendationOutput, recommendationSchema, returnsOutput,
  transactionInput,
} from "./contracts";

type Recommendation = z.infer<typeof recommendationSchema>;
type ApprovalRequest = z.infer<typeof approvalRequestSchema>;
const sandboxRecordLimit = 1000;

function structuredResult<T extends Record<string, unknown>>(schema: z.ZodType<T>, value: unknown) {
  const validated = schema.parse(value);
  return {
    content: [{ type: "text" as const, text: JSON.stringify(validated) }],
    structuredContent: validated,
  };
}

function forSku(row: { sku: string }, sku?: string) {
  return !sku || row.sku.toLowerCase() === sku.toLowerCase();
}

function forMonth(row: { date: string }, month?: string) {
  return !month || row.date.startsWith(`${month}-`);
}

export function createCommerceMcpServer() {
  const server = new McpServer(
    { name: "commerce-os-ai", version: "1.0.0" },
    { instructions: "All tools operate on CommerceOS AI synthetic sandbox data. Approval requests do not authorize or execute external actions." },
  );
  const recommendations = new Map<string, Recommendation>();
  const approvalsByAction = new Map<string, ApprovalRequest>();
  const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  const sandboxWrite = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

  server.registerTool("get_inventory", {
    description: "Read synthetic inventory, cost, and demand by SKU.",
    inputSchema: inventoryInput,
    outputSchema: inventoryOutput,
    annotations: readOnly,
  }, ({ sku, limit }) => {
    const rows = dataset.products.filter((row) => forSku(row, sku));
    return structuredResult(inventoryOutput, { inventory: rows.slice(0, limit), total: rows.length });
  });

  server.registerTool("get_orders", {
    description: "Read synthetic order lines. Filter by SKU or reporting month (YYYY-MM).",
    inputSchema: transactionInput,
    outputSchema: ordersOutput,
    annotations: readOnly,
  }, ({ sku, month, limit }) => {
    const rows = dataset.orders.filter((row) => forSku(row, sku) && forMonth(row, month));
    return structuredResult(ordersOutput, { orders: rows.slice(0, limit), total: rows.length });
  });

  server.registerTool("get_returns", {
    description: "Read synthetic returns. Filter by SKU or reporting month (YYYY-MM).",
    inputSchema: transactionInput,
    outputSchema: returnsOutput,
    annotations: readOnly,
  }, ({ sku, month, limit }) => {
    const rows = dataset.returns.filter((row) => forSku(row, sku) && forMonth(row, month));
    return structuredResult(returnsOutput, { returns: rows.slice(0, limit), total: rows.length });
  });

  server.registerTool("get_revenue_metrics", {
    description: "Calculate the synthetic store's current reporting metrics in US dollars.",
    inputSchema: emptyInput,
    outputSchema: metricsOutput,
    annotations: readOnly,
  }, () => structuredResult(metricsOutput, {
    metrics: getMetrics(dataset, { pendingApprovals: approvalsByAction.size }),
    currency: "USD",
  }));

  server.registerTool("search_store_policies", {
    description: "Search the titles and text of synthetic operating policies.",
    inputSchema: policiesInput,
    outputSchema: policiesOutput,
    annotations: readOnly,
  }, ({ query, limit }) => {
    const terms = query.toLowerCase().split(/\s+/);
    const rows = dataset.policies.filter((policy) => {
      const document = `${policy.title} ${policy.body}`.toLowerCase();
      return terms.every((term) => document.includes(term));
    });
    return structuredResult(policiesOutput, { policies: rows.slice(0, limit), total: rows.length });
  });

  server.registerTool("create_recommendation", {
    description: "Record an evidence-backed recommendation in this sandbox MCP session.",
    inputSchema: recommendationInput,
    outputSchema: recommendationOutput,
    annotations: sandboxWrite,
  }, (input) => {
    if (recommendations.size >= sandboxRecordLimit) {
      throw new Error("The sandbox recommendation limit was reached. Restart the MCP server to start a new session.");
    }

    const recommendation = recommendationSchema.parse({
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    });
    recommendations.set(recommendation.id, recommendation);
    return structuredResult(recommendationOutput, { recommendation });
  });

  server.registerTool("request_human_approval", {
    description: "Record a pending sandbox approval for a recommendation. This tool never executes the requested action.",
    inputSchema: approvalInput,
    outputSchema: approvalOutput,
    annotations: { ...sandboxWrite, idempotentHint: true },
  }, (input) => {
    if (!recommendations.has(input.recommendationId)) {
      throw new Error("The recommendation does not exist in this sandbox session.");
    }

    const key = `${input.recommendationId}/${input.action}`;
    const existing = approvalsByAction.get(key);
    if (existing) {
      return structuredResult(approvalOutput, { approval: existing });
    }
    if (approvalsByAction.size >= sandboxRecordLimit) {
      throw new Error("The sandbox approval limit was reached. Restart the MCP server to start a new session.");
    }

    const approval = approvalRequestSchema.parse({
      ...input,
      id: randomUUID(),
      status: "pending",
      createdAt: new Date().toISOString(),
    });
    approvalsByAction.set(key, approval);
    return structuredResult(approvalOutput, { approval });
  });

  return server;
}
