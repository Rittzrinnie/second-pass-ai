import { NextResponse } from "next/server";
import { getScan, updateIssue } from "@/lib/persist";
import { EXPIRED, NOT_FOUND, authorizeScanRequest } from "@/lib/scan-auth";
import { isExpired } from "@/lib/retention";
import { labelIssue } from "@/lib/labels";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string; issueId: string }> }) {
  const { id, issueId } = await ctx.params;
  if (!(await authorizeScanRequest(req, id))) return NextResponse.json(NOT_FOUND, { status: 404 });
  const body = (await req.json()) as { versionId?: string | null };
  const scan = await getScan(id);
  if (scan && isExpired(scan.expiresAt)) return NextResponse.json(EXPIRED, { status: 410 });
  const issue = scan?.issues.find((item) => item.id === issueId);
  if (!issue) return NextResponse.json({ error: "Issue not found." }, { status: 404 });
  const versionId = body.versionId ?? null;
  if (versionId && !issue.versions.some((version) => version.id === versionId)) {
    return NextResponse.json({ error: "Version not found." }, { status: 404 });
  }
  await updateIssue(id, issueId, { approvedVersionId: versionId });
  const next = await getScan(id);
  const updated = next?.issues.find((item) => item.id === issueId);
  return NextResponse.json(updated ? labelIssue(updated) : null);
}
