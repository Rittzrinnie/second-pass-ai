import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { reviewPullRequest } from "@/lib/github/review";
import { performScan } from "@/lib/scan-service";
import { db } from "@/db";
import { sites } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function signed(req: Request, body: string) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  const header = req.headers.get("x-hub-signature-256") || "";
  const digest = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  const a = Buffer.from(header);
  const b = Buffer.from(digest);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const body = await req.text();
  if (!signed(req, body)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const event = req.headers.get("x-github-event");
  const payload = JSON.parse(body) as {
    action?: string;
    repository?: { full_name?: string };
    pull_request?: { number: number };
    installation?: { id: number };
  };
  const repo = payload.repository?.full_name;
  if (!repo) return NextResponse.json({ ok: true, skipped: true });
  const installationId = payload.installation?.id ? String(payload.installation.id) : null;
  if (event === "pull_request" && payload.pull_request && ["opened", "synchronize"].includes(payload.action || "")) {
    const result = await reviewPullRequest({ repo, number: payload.pull_request.number, installationId }).catch((error) => ({
      error: error instanceof Error ? error.message : "review failed",
    }));
    return NextResponse.json({ ok: true, result });
  }
  if (event === "deployment_status" || event === "push") {
    const matches = await db.select().from(sites).where(eq(sites.githubRepo, repo));
    const scanned = [];
    for (const site of matches) {
      if (!site.verifiedAt) continue;
      const scan = await performScan({
        url: site.url,
        siteId: site.id,
        workspaceId: site.workspaceId,
        pageLimit: site.pageLimit,
        schedule: site.schedule as "daily" | "weekly" | "on_deploy",
        kind: "deploy",
      });
      scanned.push(scan.id);
    }
    return NextResponse.json({ ok: true, scanned });
  }
  return NextResponse.json({ ok: true });
}
