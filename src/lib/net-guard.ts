import { BlockList, isIP } from "net";
import { promises as dns } from "dns";

/**
 * Server-side request forgery protection. Scans, crawls and ownership checks may only reach
 * public internet addresses on the standard web ports.
 */

export class BlockedUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlockedUrlError";
  }
}

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["100::", 64],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

const BLOCKED_NAMES = /(^|\.)(localhost|local|internal|localdomain|home\.arpa)$|^metadata(\.google\.internal)?$/i;

function embeddedIpv4(address: string): string | null {
  const lower = address.toLowerCase();
  // IPv4-mapped (::ffff:a.b.c.d), IPv4-compatible (::a.b.c.d) and NAT64 (64:ff9b::a.b.c.d).
  const dotted = lower.match(/^(?:::ffff:|::|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) return dotted[1];
  const hex = lower.match(/^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex) {
    const high = parseInt(hex[1], 16);
    const low = parseInt(hex[2], 16);
    return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
  }
  return null;
}

export function isPrivateAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, "").split("%")[0];
  const family = isIP(ip);
  if (family === 4) return blocked.check(ip, "ipv4");
  if (family === 6) {
    const v4 = embeddedIpv4(ip);
    if (v4) return blocked.check(v4, "ipv4");
    return blocked.check(ip, "ipv6");
  }
  return true;
}

const ALLOWED_PORTS = new Set(["", "80", "443"]);

/** Checks scheme, credentials, port and host name without DNS. Throws BlockedUrlError. */
export function assertSafeUrlShape(input: string | URL): URL {
  let url: URL;
  try {
    url = typeof input === "string" ? new URL(input) : input;
  } catch {
    throw new BlockedUrlError("Enter a full http or https URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new BlockedUrlError("Only http and https URLs can be scanned.");
  }
  if (url.username || url.password) throw new BlockedUrlError("Remove the username and password from the URL.");
  if (!ALLOWED_PORTS.has(url.port)) throw new BlockedUrlError("Only the standard web ports 80 and 443 can be scanned.");
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host) throw new BlockedUrlError("Enter a full http or https URL.");
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new BlockedUrlError("That host cannot be scanned. Private and internal addresses are blocked.");
  } else if (BLOCKED_NAMES.test(host) || !host.includes(".")) {
    throw new BlockedUrlError("That host cannot be scanned. Private and internal addresses are blocked.");
  }
  return url;
}

export type Lookup = (hostname: string) => Promise<string[]>;

const systemLookup: Lookup = async (hostname) =>
  (await dns.lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address);

/** Full check: shape, then every address the host name resolves to must be public. */
export async function assertPublicUrl(input: string | URL, lookup: Lookup = systemLookup): Promise<URL> {
  const url = assertSafeUrlShape(input);
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (isIP(host)) return url;
  let addresses: string[];
  try {
    addresses = await lookup(host);
  } catch {
    throw new BlockedUrlError(`Could not resolve ${host}.`);
  }
  if (!addresses.length || addresses.some((address) => isPrivateAddress(address))) {
    throw new BlockedUrlError("That host cannot be scanned. It resolves to a private or internal address.");
  }
  return url;
}

/** Creates a checker that caches DNS answers for one scan. */
export function publicUrlChecker(lookup: Lookup = systemLookup) {
  const cache = new Map<string, Promise<string[]>>();
  const cached: Lookup = (host) => {
    if (!cache.has(host)) cache.set(host, lookup(host));
    return cache.get(host)!;
  };
  return async (url: string): Promise<boolean> => {
    try {
      await assertPublicUrl(url, cached);
      return true;
    } catch {
      return false;
    }
  };
}

/**
 * fetch that refuses private targets and checks every redirect hop itself.
 * Drop-in replacement for the crawl and ownership check fetches.
 */
export function createSafeFetch(lookup: Lookup = systemLookup, baseFetch: typeof fetch = fetch): typeof fetch {
  return (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    let current = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    for (let hop = 0; hop <= 5; hop += 1) {
      await assertPublicUrl(current, lookup);
      const response = await baseFetch(current, { ...init, redirect: "manual" });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        current = new URL(location, current).toString();
        continue;
      }
      return response;
    }
    throw new BlockedUrlError("Too many redirects.");
  }) as typeof fetch;
}

export const safeFetch = createSafeFetch();
