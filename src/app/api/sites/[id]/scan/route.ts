import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { performScan } from "@/lib/scan-service";
import { userCanAccessSite } from "@/lib/persist";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await ctx.params;
  const site = await userCanAccessSite(session.user.id, id);
  if (!site) return NextResponse.json({ error: "Site not found." }, { status: 404 });
  if (!site.verifiedAt) {
    return NextResponse.json(
      { error: "Verify ownership before scanning this site on a schedule. Use a one-off scan for an unverified URL." },
      { status: 400 },
    );
  }
  try {
    const scan = await performScan({
      url: site.url,
      siteId: site.id,
      workspaceId: site.workspaceId,
      userId: session.user.id,
      pageLimit: site.pageLimit,
      schedule: site.schedule,
      dismissCookieBanner: site.dismissCookieBanner,
      authCookie: site.authCookie,
      authHeader: site.authHeader,
      kind: "site",
    });
    return NextResponse.json({ id: scan.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The scan failed." }, { status: 500 });
  }
}
