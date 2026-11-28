import { promises as dns } from "dns";
import { safeFetch } from "@/lib/net-guard";

export function verificationToken(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

export function metaTag(token: string): string {
  return `<meta name="second-pass-verification" content="${token}" />`;
}

export function dnsValue(token: string): string {
  return `second-pass-verification=${token}`;
}

export function htmlHasVerification(html: string, token: string): boolean {
  const pattern = new RegExp(
    `<meta[^>]*name=["']second-pass-verification["'][^>]*content=["']${token}["'][^>]*>|<meta[^>]*content=["']${token}["'][^>]*name=["']second-pass-verification["'][^>]*>`,
    "i",
  );
  return pattern.test(html);
}

export async function dnsHasVerification(hostname: string, token: string): Promise<boolean> {
  try {
    const records = await dns.resolveTxt(hostname);
    const expected = dnsValue(token);
    return records.some((parts) => parts.join("").includes(expected));
  } catch {
    return false;
  }
}

export async function verifyOwnership(
  pageUrl: string,
  token: string,
  fetchImpl: typeof fetch = safeFetch,
): Promise<{ verified: boolean; method: "meta" | "dns" | null }> {
  try {
    const response = await fetchImpl(pageUrl, { signal: AbortSignal.timeout(10000) });
    if (response.ok && htmlHasVerification(await response.text(), token)) {
      return { verified: true, method: "meta" };
    }
  } catch {
    /* Fall through to DNS. */
  }
  const host = new URL(pageUrl).hostname;
  if (await dnsHasVerification(host, token)) return { verified: true, method: "dns" };
  return { verified: false, method: null };
}
