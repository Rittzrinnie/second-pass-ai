import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { analyzeCode } from "@/lib/code-check/analyze";
import { fixtureExplanation } from "@/lib/explain/fixtures";
import { shortId } from "@/lib/ids";
import { saveScan } from "@/lib/persist";
import { unifiedDiff } from "@/lib/text-diff";
import type { Issue, Scan } from "@/lib/types";
import { scanAccessToken } from "@/lib/access";
import { withScanToken } from "@/lib/scan-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await auth();
  const body = (await req.json()) as { code?: string; filename?: string };
  if (!body.code?.trim()) return NextResponse.json({ error: "Send code to check." }, { status: 400 });
  const filename = body.filename || "snippet.jsx";
  const findings = analyzeCode(body.code, filename);
  const createdAt = new Date().toISOString();
  const issues: Issue[] = findings.map((finding) => {
    const before = finding.snippet || body.code!.split("\n")[finding.line - 1] || "";
    const after = `<!-- ${finding.message} -->\n${before}`;
    return {
      id: shortId("issue"),
      ruleId: finding.ruleId,
      source: finding.source === "eslint" ? "custom" : "custom",
      wcag: finding.wcag,
      severity: finding.severity,
      help: finding.message,
      description: finding.message,
      selector: `${filename}:${finding.line}`,
      html: before,
      screenshot: null,
      explanation: fixtureExplanation({
        ruleId: finding.ruleId,
        help: finding.message,
        description: finding.message,
        html: before,
      }),
      versions: [
        {
          id: "proposed",
          source: "proposed",
          origin: "fixture",
          createdAt,
          notes: null,
          summary: finding.message,
          before,
          after,
          diff: unifiedDiff(filename, before, after),
          language: filename.endsWith(".css") ? "css" : "tsx",
          patchId: null,
        },
      ],
      approvedVersionId: null,
      patchId: null,
      pageUrl: filename,
      confidence: "low",
      needsReview: true,
    };
  });
  const scan: Scan = {
    id: shortId("scan"),
    siteId: null,
    url: `code://${filename}`,
    createdAt,
    status: "complete",
    issues,
    pr: null,
  };
  await saveScan(scan, {
    workspaceId: session?.workspaceId || null,
    userId: session?.user?.id || null,
    kind: "code",
  });
  if (session?.user?.id) return NextResponse.json({ id: scan.id, findings });
  return withScanToken(NextResponse.json({ id: scan.id, token: scanAccessToken(scan.id), findings }), scan.id);
}
