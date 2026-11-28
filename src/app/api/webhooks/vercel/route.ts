import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sites } from "@/db/schema";
import { performScan } from "@/lib/scan-service";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  const body = await req.text();
  const secret = process.env.VERCEL_WEBHOOK_SECRET;
  if (secret) {
    const header = req.headers.get("x-vercel-signature") || "";
    const digest = createHmac("sha1", secret).update(body).digest("hex");
    const a = Buffer.from(header);
    const b = Buffer.from(digest);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const payload = JSON.parse(body) as { type?: string; payload?: { deployment?: { meta?: { githubCommitRepo?: string } } } };
  if (payload.type !== "deployment.succeeded") return NextResponse.json({ ok: true, skipped: true });
  const repo = payload.payload?.deployment?.meta?.githubCommitRepo;
  if (!repo) return NextResponse.json({ ok: true, skipped: true });
  const matches = await db.select().from(sites).where(eq(sites.githubRepo, repo));
  const scanned = [];
  for (const site of matches) {
    if (!site.verifiedAt) continue;
    const scan = await performScan({
      url: site.url,
      siteId: site.id,
      workspaceId: site.workspaceId,
      pageLimit: site.pageLimit,
      schedule: "on_deploy",
      kind: "deploy",
    });
    scanned.push(scan.id);
  }
  return NextResponse.json({ ok: true, scanned });
}
