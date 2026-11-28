import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createPullRequest } from "@/lib/fix/pull-request";
import { openConnectedPullRequest } from "@/lib/fix/repo-pr";
import { getScan, getSite, savePullRequest } from "@/lib/persist";
import { EXPIRED, NOT_FOUND, authorizeScanRequest } from "@/lib/scan-auth";
import { isExpired } from "@/lib/retention";
import { labelPullRequest } from "@/lib/labels";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await ctx.params;
  if (!(await authorizeScanRequest(req, id))) return NextResponse.json(NOT_FOUND, { status: 404 });
  const scan = await getScan(id);
  if (!scan) return NextResponse.json(NOT_FOUND, { status: 404 });
  if (scan && isExpired(scan.expiresAt)) return NextResponse.json(EXPIRED, { status: 410 });
  try {
    const site = scan.siteId ? await getSite(scan.siteId) : null;
    const pr =
      site?.githubRepo && site.githubInstallationId
        ? await openConnectedPullRequest(scan, site)
        : await createPullRequest({
            scanId: scan.id,
            url: scan.url,
            issues: scan.issues,
            // Anonymous scans never push to a real repository.
            simulateOnly: !session?.user?.id,
          });
    await savePullRequest(id, pr);
    return NextResponse.json(labelPullRequest(pr));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not open a pull request." },
      { status: 400 },
    );
  }
}
