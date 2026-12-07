export type ApprovalStatus = "pending" | "approved" | "rejected";
export type ApprovalDecision = Exclude<ApprovalStatus, "pending">;

export function decideApproval<T extends { status: ApprovalStatus }>(
  record: T,
  decision: ApprovalDecision,
  decidedAt = new Date().toISOString(),
): Omit<T, "status" | "decidedAt"> & { status: ApprovalDecision; decidedAt: string } {
  if (record.status !== "pending") {
    throw new Error("This approval already has a decision.");
  }
  if (decision !== "approved" && decision !== "rejected") {
    throw new Error("An approval decision must be approved or rejected.");
  }

  return { ...record, status: decision, decidedAt };
}
