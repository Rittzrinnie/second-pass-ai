import { resolveScanUrl } from "@/lib/url-safety";

export type ScanScope = "page" | "site" | "selected";

import { MAX_SELECTED_PAGES } from "@/lib/scan-scope-limits";

export { MAX_SELECTED_PAGES };

export type ScopePlan = { scope: ScanScope; url: string; pageLimit: number; pages?: string[] };

export class ScopeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScopeError";
  }
}

/**
 * Decides what a POST /api/scan request may scan.
 * - Anonymous requests always scan one page, whatever pageLimit they send.
 * - Signed-in requests keep the existing pageLimit behaviour (capped at 50 in performScan).
 * - "selected" needs a signed-in user and a list of up to 5 addresses on the same site as url.
 */
export function planScanScope(
  body: { url?: string; pageLimit?: number; scope?: string; urls?: unknown },
  options: { signedIn: boolean; origin: string },
): ScopePlan {
  const url = resolveScanUrl(body.url ?? "", options.origin);
  if (body.scope === "selected") {
    if (!options.signedIn) throw new ScopeError("Sign in to scan selected pages.");
    if (!Array.isArray(body.urls) || body.urls.length === 0) throw new ScopeError("Add at least one page to scan.");
    if (body.urls.length > MAX_SELECTED_PAGES) throw new ScopeError(`Select at most ${MAX_SELECTED_PAGES} pages.`);
    const start = new URL(url);
    const pages: string[] = [];
    for (const raw of body.urls) {
      if (typeof raw !== "string") throw new ScopeError("Each page must be a URL or a path.");
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const resolved = resolveScanUrl(trimmed, start.origin);
      if (new URL(resolved).origin !== start.origin) throw new ScopeError(`${trimmed} is not on ${start.host}. Selected pages must be on the same site.`);
      if (!pages.includes(resolved)) pages.push(resolved);
    }
    if (pages.length === 0) throw new ScopeError("Add at least one page to scan.");
    return { scope: "selected", url: pages[0], pageLimit: pages.length, pages };
  }
  const requested = Number.isFinite(body.pageLimit) ? Math.floor(body.pageLimit as number) : 1;
  const pageLimit = options.signedIn ? Math.max(1, requested) : 1;
  return { scope: pageLimit > 1 ? "site" : "page", url, pageLimit };
}
