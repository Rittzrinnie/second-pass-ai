import { NextResponse } from "next/server";
import { appendRevision, createRevision } from "@/lib/fix/revise";
import { addScanTokens, getScan, replaceIssueVersions } from "@/lib/persist";
import { measureTokens } from "@/lib/explain/grok";
import { EXPIRED, NOT_FOUND, authorizeScanRequest } from "@/lib/scan-auth";
import { isExpired } from "@/lib/retention";
import { labelIssue } from "@/lib/labels";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request, ctx: { params: Promise<{ id: string; issueId: string }> }) {
  const { id, issueId } = await ctx.params;
  if (!(await authorizeScanRequest(req, id))) return NextResponse.json(NOT_FOUND, { status: 404 });
  const body = (await req.json()) as { notes?: string };
  const notes = (body.notes ?? "").trim();
  if (!notes) return NextResponse.json({ error: "Add your own solution or notes before running." }, { status: 400 });
  const scan = await getScan(id);
  if (scan && isExpired(scan.expiresAt)) return NextResponse.json(EXPIRED, { status: 410 });
  const issue = scan?.issues.find((item) => item.id === issueId);
  if (!issue) return NextResponse.json({ error: "Issue not found." }, { status: 404 });
  const { result: revision, tokens } = await measureTokens(() => createRevision(issue, notes));
  await addScanTokens(id, tokens).catch(() => undefined);
  const next = appendRevision(issue, revision);
  await replaceIssueVersions(id, issueId, next.versions);
  const saved = await getScan(id);
  const updated = saved?.issues.find((item) => item.id === issueId);
  return NextResponse.json(updated ? labelIssue(updated) : null);
}
