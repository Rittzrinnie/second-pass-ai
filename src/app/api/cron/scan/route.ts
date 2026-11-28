import { NextResponse } from "next/server";
import { diffIssues } from "@/lib/sites/scan-diff";
import { cronAuthorized } from "@/lib/sites/schedule";
import { deleteExpiredScans, dueSites, listWorkspaceScans } from "@/lib/persist";
import { performScan } from "@/lib/scan-service";
import { notifyNewIssues } from "@/lib/notify";
import { db } from "@/db";
import { workspaces } from "@/db/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

async function run(req: Request) {
  if (
    !cronAuthorized(req.headers.get("authorization"), {
      secret: process.env.CRON_SECRET,
      nodeEnv: process.env.NODE_ENV,
    })
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Retention: delete scans past their expiry date before scanning anything new.
  const expiredDeleted = await deleteExpiredScans(new Date()).catch(() => null);
  const due = await dueSites(new Date());
  const scanned = [];
  const failed = [];
  for (const site of due) {
    try {
      const before = await listWorkspaceScans(site.workspaceId);
      const previous = before.find((scan) => scan.siteId === site.id);
      const previousFull = previous ? await import("@/lib/persist").then((mod) => mod.getScan(previous.id)) : null;
      const scan = await performScan({
        url: site.url,
        siteId: site.id,
        workspaceId: site.workspaceId,
        pageLimit: site.pageLimit,
        schedule: site.schedule,
        dismissCookieBanner: site.dismissCookieBanner,
        authCookie: site.authCookie,
        authHeader: site.authHeader,
        kind: "site",
      });
      const diff = diffIssues(previousFull?.issues ?? null, scan.issues);
      const workspace = await db.select().from(workspaces).where(eq(workspaces.id, site.workspaceId)).limit(1);
      if (workspace[0]?.notifyEmail && diff.added.length) {
        await notifyNewIssues(workspace[0].notifyEmail, site.name, diff.added.length).catch(() => undefined);
      }
      scanned.push({ siteId: site.id, scanId: scan.id, newIssues: diff.added.length });
    } catch (error) {
      failed.push({ siteId: site.id, error: error instanceof Error ? error.message : "The scan failed." });
    }
  }
  return NextResponse.json({ scanned, failed, expiredDeleted });
}

export function GET(req: Request) {
  return run(req);
}

export function POST(req: Request) {
  return run(req);
}
