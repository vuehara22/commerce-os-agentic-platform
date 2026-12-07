import { z } from "zod";
import { metricsSchema, orderSchema, policySchema, productSchema, returnSchema } from "../lib/commerce";

const sku = z.string().trim().min(1).max(64);
const limit = z.number().int().min(1).max(250).default(50);
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const recordId = z.string().uuid();

const recommendationInput = z.object({
  title: z.string().trim().min(4).max(140),
  rationale: z.string().trim().min(10).max(1200),
  evidence: z.array(z.string().trim().min(1).max(300)).min(1).max(10),
  estimatedImpact: z.number().finite().nonnegative().max(100_000_000),
});

const approvalInput = z.object({
  recommendationId: recordId,
  action: z.enum(["inventory_change", "ad_budget_change", "refund_review", "customer_contact"]),
  reason: z.string().trim().min(8).max(500),
});

export const recommendationSchema = recommendationInput.extend({
  id: recordId,
  createdAt: z.string().datetime(),
});

export const approvalRequestSchema = approvalInput.extend({
  id: recordId,
  status: z.literal("pending"),
  createdAt: z.string().datetime(),
});

export const inventoryInput = z.object({ sku: sku.optional(), limit });
export const transactionInput = inventoryInput.extend({ month: month.optional() });
export const emptyInput = z.object({}).strict();
export const policiesInput = z.object({ query: z.string().trim().min(2).max(100), limit });
export { recommendationInput, approvalInput };

export const inventoryOutput = z.object({ inventory: z.array(productSchema), total: z.number().int().nonnegative() });
export const ordersOutput = z.object({ orders: z.array(orderSchema), total: z.number().int().nonnegative() });
export const returnsOutput = z.object({ returns: z.array(returnSchema), total: z.number().int().nonnegative() });
export const metricsOutput = z.object({ metrics: metricsSchema, currency: z.literal("USD") });
export const policiesOutput = z.object({ policies: z.array(policySchema), total: z.number().int().nonnegative() });
export const recommendationOutput = z.object({ recommendation: recommendationSchema });
export const approvalOutput = z.object({ approval: approvalRequestSchema });
