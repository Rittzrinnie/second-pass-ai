import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createPullRequest } from "@/lib/fix/pull-request";
import { openConnectedPullRequest } from "@/lib/fix/repo-pr";
import { getScan, getSite, savePullRequest, userCanAccessScan } from "@/lib/persist";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await ctx.params;
  if (session?.user?.id) {
    const allowed = await userCanAccessScan(session.user.id, id);
    if (!allowed) return NextResponse.json({ error: "Scan not found." }, { status: 404 });
  }
  const scan = await getScan(id);
  if (!scan) return NextResponse.json({ error: "Scan not found." }, { status: 404 });
  try {
    const site = scan.siteId ? await getSite(scan.siteId) : null;
    const pr =
      site?.githubRepo && site.githubInstallationId
        ? await openConnectedPullRequest(scan, site)
        : await createPullRequest({ scanId: scan.id, url: scan.url, issues: scan.issues });
    await savePullRequest(id, pr);
    return NextResponse.json(pr);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not open a pull request." },
      { status: 400 },
    );
  }
}
