import { z } from "zod";
import type { AuditSummaryProvider } from "./commerce";

const providerResponse = z.object({
  status: z.literal("completed"),
  output: z.array(z.object({
    content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
  })),
});

export function createAuditSummaryProvider(): AuditSummaryProvider | undefined {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return undefined;
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4.1-mini";

  return async (input) => {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        model,
        store: false,
        instructions: "Summarize these synthetic commerce audit findings for a US operations executive in 80 words or fewer. Use only supplied evidence. Do not recalculate impact, add claims, or imply that changes were executed. Respond with plain text.",
        input: JSON.stringify(input),
        max_output_tokens: 320,
      }),
    });
    if (!response.ok) throw new Error("The optional summary request failed.");
    const parsed = providerResponse.parse(await response.json());
    return parsed.output
      .flatMap((item) => item.content ?? [])
      .filter((item) => item.type === "output_text")
      .map((item) => item.text?.trim())
      .filter(Boolean)
      .join("\n");
  };
}
