import { NextResponse } from "next/server";
import { performScan } from "@/lib/scan-service";
import { getSite } from "@/lib/persist";
import { cronAuthorized } from "@/lib/sites/schedule";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (
    !cronAuthorized(req.headers.get("authorization"), {
      secret: process.env.CRON_SECRET,
      nodeEnv: process.env.NODE_ENV,
    })
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const site = await getSite(id);
  if (!site) return NextResponse.json({ error: "Site not found." }, { status: 404 });
  if (!site.verifiedAt) return NextResponse.json({ error: "Site is not verified." }, { status: 400 });
  try {
    const scan = await performScan({
      url: site.url,
      siteId: site.id,
      workspaceId: site.workspaceId,
      pageLimit: site.pageLimit,
      schedule: "on_deploy",
      dismissCookieBanner: site.dismissCookieBanner,
      authCookie: site.authCookie,
      authHeader: site.authHeader,
      kind: "deploy",
    });
    return NextResponse.json({ id: scan.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The scan failed." }, { status: 500 });
  }
}
