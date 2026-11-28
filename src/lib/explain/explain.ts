import { cacheKey } from "@/lib/ids";
import type { Explanation, RawFinding } from "@/lib/types";
import { fixtureExplanation } from "@/lib/explain/fixtures";
import { grokJson } from "@/lib/explain/grok";

const SYSTEM = `You explain web accessibility findings to designers and front-end developers.
Write plain language, short sentences, no jargon without a gloss.
Return JSON only with this shape:
{"en":{"what":"","who":"","why":""},"de":{"what":"","who":"","why":""}}
"what" says what is wrong on the page.
"who" says which people are excluded or disadvantaged.
"why" says why it matters under the German BFSG and the European Accessibility Act.
Do not say the organisation is non-compliant, do not give a legal opinion, and do not call this a certificate.
German must be natural German, not a word-for-word gloss.`;

function isExplanation(value: unknown): value is { en: Explanation["en"]; de: Explanation["de"] } {
  if (!value || typeof value !== "object") return false;
  const record = value as { en?: Explanation["en"]; de?: Explanation["de"] };
  for (const side of [record.en, record.de]) {
    if (!side) return false;
    if (!side.what || !side.who || !side.why) return false;
  }
  return true;
}

export async function explainFinding(
  finding: Pick<RawFinding, "ruleId" | "help" | "description" | "html" | "selector" | "wcag">,
  cache: Record<string, Explanation>,
  options?: { refresh?: boolean; fetchImpl?: typeof fetch },
): Promise<Explanation> {
  const key = cacheKey(finding.ruleId, finding.selector, finding.html);
  if (!options?.refresh && cache[key]) return cache[key];
  const fallback = fixtureExplanation(finding);
  if (!process.env.XAI_API_KEY) return fallback;
  try {
    const raw = await grokJson(
      SYSTEM,
      JSON.stringify({
        rule: finding.ruleId,
        wcag: finding.wcag,
        help: finding.help,
        description: finding.description,
        selector: finding.selector,
        html: finding.html.slice(0, 800),
      }),
      options?.fetchImpl,
    );
    if (!isExplanation(raw)) throw new Error("shape");
    const explanation: Explanation = { ...raw, origin: "grok" };
    cache[key] = explanation;
    return explanation;
  } catch {
    return {
      ...fallback,
      warning: "Grok was unavailable. Showing the saved explanation.",
    };
  }
}
