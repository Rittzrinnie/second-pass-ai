import { AsyncLocalStorage } from "node:async_hooks";

export class GrokError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GrokError";
  }
}

export function parseModelJson(text: string): unknown {
  const trimmed = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(trimmed);
}

type GrokResponse = {
  choices?: { message?: { content?: string } }[];
  usage?: { total_tokens?: number; prompt_tokens?: number; completion_tokens?: number };
};

const meter = new AsyncLocalStorage<{ tokens: number }>();

/** Tokens reported by the xAI API in a response, or 0 when it reports none. */
export function usageTokens(data: Pick<GrokResponse, "usage">): number {
  const usage = data.usage;
  if (!usage) return 0;
  const total = usage.total_tokens ?? (usage.prompt_tokens ?? 0) + (usage.completion_tokens ?? 0);
  return Number.isFinite(total) && total > 0 ? Math.round(total) : 0;
}

/**
 * Runs work and counts the AI tokens every grokJson call inside it used, as reported by the API.
 * Rule checks and saved explanations use no tokens, so without XAI_API_KEY the count is 0.
 */
export async function measureTokens<T>(work: () => Promise<T>): Promise<{ result: T; tokens: number }> {
  const store = { tokens: 0 };
  const result = await meter.run(store, work);
  return { result, tokens: store.tokens };
}

export async function grokJson(system: string, user: string, fetchImpl: typeof fetch = fetch): Promise<unknown> {
  const key = process.env.XAI_API_KEY;
  if (!key) throw new GrokError("NO_KEY");
  const model = process.env.XAI_MODEL || "grok-4.7";
  const base = (process.env.XAI_BASE_URL || "https://api.x.ai/v1").replace(/\/$/, "");
  let response: Response;
  try {
    response = await fetchImpl(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "request failed";
    throw new GrokError(message);
  }
  if (!response.ok) {
    throw new GrokError(`xAI returned ${response.status}`);
  }
  const data = (await response.json()) as GrokResponse;
  const store = meter.getStore();
  if (store) store.tokens += usageTokens(data);
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new GrokError("xAI returned an empty response");
  try {
    return parseModelJson(content);
  } catch {
    throw new GrokError("xAI did not return JSON");
  }
}
