import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { appendRevision, createRevision } from "@/lib/fix/revise";
import { getScan, replaceIssueVersions, userCanAccessScan } from "@/lib/persist";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request, ctx: { params: Promise<{ id: string; issueId: string }> }) {
  const session = await auth();
  const { id, issueId } = await ctx.params;
  if (session?.user?.id) {
    const allowed = await userCanAccessScan(session.user.id, id);
    if (!allowed) return NextResponse.json({ error: "Scan not found." }, { status: 404 });
  }
  const body = (await req.json()) as { notes?: string };
  const notes = (body.notes ?? "").trim();
  if (!notes) return NextResponse.json({ error: "Add your own solution or notes before running." }, { status: 400 });
  const scan = await getScan(id);
  const issue = scan?.issues.find((item) => item.id === issueId);
  if (!issue) return NextResponse.json({ error: "Issue not found." }, { status: 404 });
  const revision = await createRevision(issue, notes);
  const next = appendRevision(issue, revision);
  await replaceIssueVersions(issueId, next.versions);
  const saved = await getScan(id);
  return NextResponse.json(saved?.issues.find((item) => item.id === issueId));
}
