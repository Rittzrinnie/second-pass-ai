import { isIP } from "net";
import { isPrivateAddress } from "@/lib/net-guard";

const BLOCKED_HOSTS = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "metadata.internal",
  "0.0.0.0",
]);

export function resolveScanUrl(input: string, origin: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new Error("Enter a URL.");
  let url: URL;
  try {
    url = trimmed.startsWith("/") ? new URL(trimmed, origin) : new URL(trimmed);
  } catch {
    throw new Error("Enter a full URL or a path on this app, such as /demo/lindenmarkt.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https URLs can be scanned.");
  }
  if (url.username || url.password) {
    throw new Error("Remove the username and password from the URL.");
  }
  // Paths are this app's own pages. Everything else must not name a private host directly;
  // DNS and redirects are checked again when the scan runs.
  if (isBlockedHost(url.hostname) || (!trimmed.startsWith("/") && isPrivateLiteral(url.hostname))) {
    throw new Error("That host cannot be scanned. Private and internal addresses are blocked.");
  }
  return url.toString();
}

export function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (BLOCKED_HOSTS.has(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  return false;
}

function isPrivateLiteral(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (isIP(host)) return isPrivateAddress(host);
  return host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal");
}

export function requestOrigin(req: Request): string {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  if (host) return `${proto}://${host}`;
  return process.env.APP_ORIGIN || "http://127.0.0.1:3847";
}

export function absoluteAppUrl(input: string): string {
  if (input.startsWith("/")) {
    const origin = process.env.APP_ORIGIN || "http://127.0.0.1:3847";
    return new URL(input, origin).toString();
  }
  return input;
}

export function isLindenmarktDemo(url: string): boolean {
  try {
    const path = new URL(url, "http://127.0.0.1").pathname.replace(/\/$/, "");
    return path === "/demo/lindenmarkt";
  } catch {
    return false;
  }
}


export class ScanRedirectError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScanRedirectError";
  }
}

const LOGIN_PATH = /^\/(login|log-in|signin|sign-in|sso|sso-api|auth|authenticate|account\/login|users\/sign_in)(\/|$)/i;

function bareHost(host: string): string {
  return host.toLowerCase().replace(/^www\./, "");
}

/**
 * Compares the page a scan asked for with the page the browser ended on. Returns a clear
 * message when the final page differs materially (another host, or a login page), and null
 * when it is the same page. Query strings are never included in the message.
 */
export function redirectProblem(requested: string, finalUrl: string): string | null {
  let from: URL;
  let to: URL;
  try {
    from = new URL(requested);
    to = new URL(finalUrl);
  } catch {
    return null;
  }
  const where = `${to.origin}${to.pathname}`;
  if (bareHost(from.host) !== bareHost(to.host)) {
    return `The page redirected to ${where} instead of loading ${from.origin}${from.pathname}. Nothing was saved. If the site needs a login, add an auth cookie or header and scan again.`;
  }
  if (LOGIN_PATH.test(to.pathname) && !LOGIN_PATH.test(from.pathname)) {
    return `The page redirected to a login page (${where}) instead of loading ${from.origin}${from.pathname}. Nothing was saved. If the site needs a login, add an auth cookie or header and scan again.`;
  }
  return null;
}
