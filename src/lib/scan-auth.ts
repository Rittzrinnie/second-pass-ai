import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { memberships, scans } from "@/db/schema";
import { EXPIRED_MESSAGE } from "@/lib/retention";
import {
  SCAN_COOKIE_MAX_AGE,
  SCAN_TOKEN_HEADER,
  cookieFrom,
  decideScanAccess,
  scanAccessToken,
  scanCookieName,
} from "@/lib/access";

export async function memberRole(userId: string | null | undefined, workspaceId: string | null | undefined) {
  if (!userId || !workspaceId) return null;
  const rows = await db
    .select({ role: memberships.role })
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.workspaceId, workspaceId)))
    .limit(1);
  return rows[0]?.role ?? null;
}

export async function viewerCanAccessScan(scanId: string, viewer: { userId: string | null; token: string | null }) {
  const rows = await db
    .select({ workspaceId: scans.workspaceId, userId: scans.userId })
    .from(scans)
    .where(eq(scans.id, scanId))
    .limit(1);
  const scan = rows[0] ?? null;
  const isMember = scan?.workspaceId ? Boolean(await memberRole(viewer.userId, scan.workspaceId)) : false;
  return decideScanAccess(scan, scanId, { ...viewer, isMember });
}

/** For API routes: signed-in membership, or the scan's access token from header or cookie. */
export async function authorizeScanRequest(req: Request, scanId: string) {
  const session = await auth();
  const token = req.headers.get(SCAN_TOKEN_HEADER) || cookieFrom(req.headers.get("cookie"), scanCookieName(scanId));
  return viewerCanAccessScan(scanId, { userId: session?.user?.id || null, token });
}

/** For pages: the same rule, reading the access cookie. */
export async function authorizeScanPage(scanId: string) {
  const session = await auth();
  const jar = await cookies();
  return viewerCanAccessScan(scanId, {
    userId: session?.user?.id || null,
    token: jar.get(scanCookieName(scanId))?.value ?? null,
  });
}

/** Gives the creator of an anonymous scan its access token, as a cookie and in the body. */
export function withScanToken(response: NextResponse, scanId: string) {
  response.cookies.set(scanCookieName(scanId), scanAccessToken(scanId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SCAN_COOKIE_MAX_AGE,
  });
  return response;
}

export const NOT_FOUND = { error: "Scan not found." };
export const EXPIRED = { error: EXPIRED_MESSAGE, code: "expired" };
