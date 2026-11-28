import { createHash, randomBytes } from "crypto";

export function shortId(prefix: string): string {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

export function issueId(ruleId: string, selector: string): string {
  return createHash("sha256").update(`${ruleId}\n${selector}`).digest("hex").slice(0, 16);
}

export function cacheKey(ruleId: string, selector: string, html: string): string {
  return createHash("sha256")
    .update(`${ruleId}\n${selector}\n${html.slice(0, 500)}`)
    .digest("hex");
}
