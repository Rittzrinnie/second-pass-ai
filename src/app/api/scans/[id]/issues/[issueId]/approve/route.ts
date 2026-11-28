import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getScan, updateIssue, userCanAccessScan } from "@/lib/persist";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string; issueId: string }> }) {
  const session = await auth();
  const { id, issueId } = await ctx.params;
  if (session?.user?.id) {
    const allowed = await userCanAccessScan(session.user.id, id);
    if (!allowed) return NextResponse.json({ error: "Scan not found." }, { status: 404 });
  }
  const body = (await req.json()) as { versionId?: string | null };
  const scan = await getScan(id);
  const issue = scan?.issues.find((item) => item.id === issueId);
  if (!issue) return NextResponse.json({ error: "Issue not found." }, { status: 404 });
  const versionId = body.versionId ?? null;
  if (versionId && !issue.versions.some((version) => version.id === versionId)) {
    return NextResponse.json({ error: "Version not found." }, { status: 404 });
  }
  await updateIssue(id, issueId, { approvedVersionId: versionId });
  const next = await getScan(id);
  return NextResponse.json(next?.issues.find((item) => item.id === issueId));
}
