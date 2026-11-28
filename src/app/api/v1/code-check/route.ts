import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { analyzeCode, jsxToHtml } from "@/lib/code-check/analyze";
import { collectFindings, launchBrowser } from "@/lib/scanner/scan";
import { consumeRateLimit, workspaceForToken } from "@/lib/rate-limit";
import type { CodeFinding } from "@/lib/code-check/analyze";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const header = req.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : "";
  const tokenWorkspace = bearer ? await workspaceForToken(bearer).catch(() => null) : null;
  const session = tokenWorkspace ? null : await auth();
  const workspaceId = tokenWorkspace || session?.workspaceId || null;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const allowed = await consumeRateLimit(workspaceId ? `code:${workspaceId}` : `code-ip:${ip}`, workspaceId ? 120 : 30, 60 * 60 * 1000);
  if (!allowed) return NextResponse.json({ error: "Code check rate limit reached." }, { status: 429 });
  const body = (await req.json()) as { code?: string; filename?: string; axe?: boolean };
  if (!body.code?.trim()) return NextResponse.json({ error: "Send code to check." }, { status: 400 });
  const filename = body.filename || "snippet.jsx";
  const findings: CodeFinding[] = analyzeCode(body.code, filename);
  if (body.axe !== false) {
    try {
      const browser = await launchBrowser();
      const context = await browser.newContext();
      // User-supplied markup must not reach the network (SSRF).
      await context.route("**/*", (route) => route.abort());
      const page = await context.newPage();
      const html = `<!DOCTYPE html><html lang="en"><head><title>Code check</title></head><body>${jsxToHtml(body.code)}</body></html>`;
      await page.setContent(html, { waitUntil: "load" });
      const axe = await collectFindings(page);
      await browser.close();
      for (const issue of axe) {
        if (findings.some((finding) => finding.ruleId === issue.ruleId)) continue;
        findings.push({
          ruleId: issue.ruleId,
          severity: issue.severity,
          wcag: issue.wcag,
          message: issue.help,
          line: 1,
          column: 1,
          snippet: issue.html.slice(0, 180),
          source: "axe",
        });
      }
    } catch {
      /* Static findings still return when Chromium is unavailable. */
    }
  }
  return NextResponse.json({
    findings,
    disclaimer:
      "This is an automated screening, not a legal assessment or a BFSG conformity certificate. Automated checks find only part of all issues.",
  });
}
