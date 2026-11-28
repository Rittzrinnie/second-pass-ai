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
};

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
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new GrokError("xAI returned an empty response");
  try {
    return parseModelJson(content);
  } catch {
    throw new GrokError("xAI did not return JSON");
  }
}
