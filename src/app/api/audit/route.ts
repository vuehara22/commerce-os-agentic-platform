import { createAuditSummaryProvider } from "@/lib/audit-provider";
import { runAudit, type AgentExecution, type AuditResult } from "@/lib/commerce";

export type AuditEvent =
  | { type: "execution"; execution: AgentExecution }
  | { type: "result"; audit: AuditResult }
  | { type: "error"; message: string };

export function POST() {
  const encoder = new TextEncoder();
  let cancelled = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: AuditEvent) => {
        if (!cancelled) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        const audit = await runAudit(undefined, {
          summaryProvider: createAuditSummaryProvider(),
          onExecution: (execution) => send({ type: "execution", execution })
        });
        send({ type: "result", audit });
      } catch {
        send({ type: "error", message: "The audit could not complete. Please try again." });
      } finally {
        if (!cancelled) controller.close();
      }
    },
    cancel() { cancelled = true; }
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" }
  });
}
