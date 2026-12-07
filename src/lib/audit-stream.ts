import type { AuditEvent } from "@/app/api/audit/route";
import type { AgentExecution, AuditResult } from "./commerce";

export async function requestAudit(onExecution: (execution: AgentExecution) => void): Promise<AuditResult> {
  const response = await fetch("/api/audit", { method: "POST" });
  if (!response.ok || !response.body) throw new Error("The audit could not complete. Please try again.");

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let result: AuditResult | undefined;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (pending + value).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line) continue;
        const event: AuditEvent = JSON.parse(line);
        if (event.type === "execution") onExecution(event.execution);
        if (event.type === "result") result = event.audit;
        if (event.type === "error") throw new Error(event.message);
      }
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }

  if (!result) throw new Error("The audit ended before the results were available.");
  return result;
}
