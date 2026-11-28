import { safeFetch } from "@/lib/net-guard";

export function parseSitemap(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((match) => match[1].trim());
}

export function parseLinks(html: string, base: string): string[] {
  const origin = new URL(base).origin;
  const found = new Set<string>();
  for (const match of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
    try {
      const url = new URL(match[1], base);
      if (url.origin !== origin) continue;
      if (!["http:", "https:"].includes(url.protocol)) continue;
      url.hash = "";
      found.add(url.toString());
    } catch {
      continue;
    }
  }
  return [...found];
}

export async function discoverUrls(
  start: string,
  limit: number,
  fetchImpl: typeof fetch = safeFetch,
): Promise<string[]> {
  const origin = new URL(start).origin;
  const pages: string[] = [];
  const seen = new Set<string>();
  const add = (value: string) => {
    if (pages.length >= limit || seen.has(value)) return;
    try {
      if (new URL(value).origin !== origin) return;
    } catch {
      return;
    }
    seen.add(value);
    pages.push(value);
  };
  add(start);
  try {
    const sitemap = await fetchImpl(new URL("/sitemap.xml", origin).toString(), {
      signal: AbortSignal.timeout(8000),
    });
    if (sitemap.ok) {
      const xml = await sitemap.text();
      for (const loc of parseSitemap(xml)) add(loc);
    }
  } catch {
    /* A missing sitemap is normal. */
  }
  if (pages.length >= limit) return pages.slice(0, limit);
  try {
    const response = await fetchImpl(start, { signal: AbortSignal.timeout(8000) });
    if (response.ok) {
      for (const link of parseLinks(await response.text(), start)) add(link);
    }
  } catch {
    /* The browser scan still opens the start URL. */
  }
  return pages.slice(0, limit);
}
