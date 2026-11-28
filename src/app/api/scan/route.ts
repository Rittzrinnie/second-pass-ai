import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { performScan } from "@/lib/scan-service";
import { consumeRateLimit } from "@/lib/rate-limit";
import { ScanRedirectError, requestOrigin, resolveScanUrl } from "@/lib/url-safety";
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
  let body: { url?: string; pageLimit?: number };
  try {
    body = (await req.json()) as { url?: string; pageLimit?: number };
  } catch {
    return NextResponse.json({ error: "Send a JSON body with a url." }, { status: 400 });
  }
  let url: string;
  try {
    url = resolveScanUrl(body.url ?? "", requestOrigin(req));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Enter a URL." }, { status: 400 });
  }
  try {
    const scan = await performScan({
      url,
      workspaceId: session?.workspaceId || null,
      userId: session?.user?.id || null,
      pageLimit: body.pageLimit ?? 1,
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
