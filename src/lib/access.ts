import { createHmac, timingSafeEqual } from "crypto";

/**
 * Access rules for scans, shared by API routes and pages.
 *
 * - A scan that belongs to a workspace is visible only to signed-in members of that workspace.
 * - A scan made by a signed-in user without a workspace is visible only to that user.
 * - An anonymous one-off scan (including the built-in Lindenmarkt demo) is visible only to
 *   whoever holds its access token. The token is an HMAC of the scan id with AUTH_SECRET, so
 *   nothing new is stored. The creator gets it as an HttpOnly cookie and in the JSON response.
 *
 * Every denial looks the same as "not found", so scan ids cannot be probed.
 */

export const SCAN_TOKEN_HEADER = "x-scan-token";
export const SCAN_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export function scanCookieName(scanId: string): string {
  return `sp_scan_${scanId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

function signingSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set to issue scan access tokens.");
  }
  return "second-pass-local-development-only";
}

export function scanAccessToken(scanId: string): string {
  return createHmac("sha256", signingSecret()).update(`scan-access:${scanId}`).digest("base64url");
}

export function validScanToken(scanId: string, token: string | null | undefined): boolean {
  if (!token) return false;
  const expected = Buffer.from(scanAccessToken(scanId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export type ScanOwnership = { workspaceId: string | null; userId: string | null };

export function decideScanAccess(
  scan: ScanOwnership | null,
  scanId: string,
  viewer: { userId: string | null; token: string | null; isMember: boolean },
): boolean {
  if (!scan) return false;
  if (scan.workspaceId) return Boolean(viewer.userId) && viewer.isMember;
  if (scan.userId) return viewer.userId === scan.userId;
  return validScanToken(scanId, viewer.token);
}

export type Role = "owner" | "member";
export type WorkspaceAction = "read" | "edit" | "delete" | "manage";

/** Members can read, scan and edit sites. Only owners delete sites, invite people and manage tokens. */
export function roleAllows(role: string | null | undefined, action: WorkspaceAction): boolean {
  if (role === "owner") return true;
  if (role === "member") return action === "read" || action === "edit";
  return false;
}

/** Reads one cookie from a Cookie header without a parser dependency. */
export function cookieFrom(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
}
