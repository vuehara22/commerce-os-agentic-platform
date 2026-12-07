import { describe, expect, it } from "vitest";
import { decideApproval, type ApprovalDecision } from "../src/lib/approvals";

describe("sandbox approval decisions", () => {
  const decidedAt = "2026-08-01T13:15:00.000Z";
  const record = { id: "approval-1", status: "pending" as const, reason: "Review the forecast" };

  it.each(["approved", "rejected"] as const)("records %s without mutating the request", (decision) => {
    expect(decideApproval(record, decision, decidedAt)).toEqual({ ...record, status: decision, decidedAt });
    expect(record.status).toBe("pending");
  });

  it("rejects repeated or reversed decisions", () => {
    const approved = decideApproval(record, "approved", decidedAt);
    expect(() => decideApproval(approved, "approved")).toThrow("already has a decision");
    expect(() => decideApproval(approved, "rejected")).toThrow("already has a decision");
    const rejected = decideApproval(record, "rejected", decidedAt);
    expect(() => decideApproval(rejected, "approved")).toThrow("already has a decision");
  });

  it("rejects an invalid runtime status", () => {
    expect(() => decideApproval(record, "pending" as ApprovalDecision)).toThrow("must be approved or rejected");
  });
});
