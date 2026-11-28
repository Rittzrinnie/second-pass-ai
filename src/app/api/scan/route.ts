import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { performScan } from "@/lib/scan-service";
import { consumeRateLimit } from "@/lib/rate-limit";
import { ScanRedirectError, requestOrigin } from "@/lib/url-safety";
import { ScopeError, planScanScope, type ScopePlan } from "@/lib/scan-scope";
import { BlockedUrlError } from "@/lib/net-guard";
import { scanAccessToken } from "@/lib/access";
import { withScanToken } from "@/lib/scan-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  const session = await auth();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const allowed = await consumeRateLimit(
    session?.user?.id ? `user:${session.user.id}` : `ip:${ip}`,
    session?.user?.id ? 30 : 8,
    60 * 60 * 1000,
  );
  if (!allowed) {
    return NextResponse.json({ error: "Scan rate limit reached. Try again later." }, { status: 429 });
  }
  let body: { url?: string; pageLimit?: number; scope?: string; urls?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Send a JSON body with a url." }, { status: 400 });
  }
  let plan: ScopePlan;
  try {
    plan = planScanScope(body, { signedIn: Boolean(session?.user?.id), origin: requestOrigin(req) });
  } catch (error) {
    const status = error instanceof ScopeError && !session?.user?.id ? 403 : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Enter a URL." }, { status });
  }
  try {
    const scan = await performScan({
      url: plan.url,
      workspaceId: session?.workspaceId || null,
      userId: session?.user?.id || null,
      // Anonymous scans are always one page; see planScanScope.
      pageLimit: plan.pageLimit,
      pages: plan.pages,
      scope: plan.scope,
      kind: "public",
      appOrigin: requestOrigin(req),
    });
    if (session?.user?.id) return NextResponse.json({ id: scan.id });
    // Anonymous scan: only the holder of this token (cookie or x-scan-token header) can open it.
    return withScanToken(NextResponse.json({ id: scan.id, token: scanAccessToken(scan.id) }), scan.id);
  } catch (error) {
    if (error instanceof BlockedUrlError) {
      return NextResponse.json({ error: error.message, code: "blocked" }, { status: 400 });
    }
    if (error instanceof ScanRedirectError) {
      return NextResponse.json({ error: error.message, code: "redirected" }, { status: 422 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "The scan failed." }, { status: 500 });
  }
}
