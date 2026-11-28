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
  if (isBlockedHost(url.hostname)) {
    throw new Error("That host cannot be scanned.");
  }
  return url.toString();
}

export function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (BLOCKED_HOSTS.has(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  return false;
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
