import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { sites } from "@/db/schema";
import { shortId } from "@/lib/ids";
import { listSites } from "@/lib/persist";
import { addInterval } from "@/lib/sites/schedule";
import type { Schedule } from "@/lib/types";
import { verificationToken } from "@/lib/verify-site";
import { resolveScanUrl } from "@/lib/url-safety";
import { assertPublicUrl } from "@/lib/net-guard";
import { roleAllows } from "@/lib/access";
import { memberRole } from "@/lib/scan-auth";

export const dynamic = "force-dynamic";

const schedules = new Set<Schedule>(["daily", "weekly", "on_deploy"]);

export async function GET() {
  const session = await auth();
  if (!session?.workspaceId || !session.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!roleAllows(await memberRole(session.user.id, session.workspaceId), "read")) {
    return NextResponse.json({ error: "You are not a member of this workspace." }, { status: 403 });
  }
  return NextResponse.json({ sites: await listSites(session.workspaceId) });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.workspaceId || !session.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  if (!roleAllows(await memberRole(session.user.id, session.workspaceId), "edit")) {
    return NextResponse.json({ error: "You are not a member of this workspace." }, { status: 403 });
  }
  let body: {
    name?: string;
    url?: string;
    schedule?: string;
    pageLimit?: number;
    dismissCookieBanner?: boolean;
    githubRepo?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Send JSON with name, url, and schedule." }, { status: 400 });
  }
  const name = (body.name ?? "").trim();
  const schedule = body.schedule as Schedule;
  if (!name || !body.url) return NextResponse.json({ error: "Name and URL are required." }, { status: 400 });
  if (!schedules.has(schedule)) {
    return NextResponse.json({ error: "Schedule must be daily, weekly, or on_deploy." }, { status: 400 });
  }
  let url: string;
  try {
    url = resolveScanUrl(body.url, "https://second-pass.local");
    await assertPublicUrl(url);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Enter a URL." }, { status: 400 });
  }
  const pageLimit = Math.min(Math.max(body.pageLimit ?? 10, 1), 50);
  const id = shortId("site");
  const [site] = await db
    .insert(sites)
    .values({
      id,
      workspaceId: session.workspaceId,
      name,
      url,
      schedule,
      verificationToken: verificationToken(),
      githubRepo: body.githubRepo?.trim() || null,
      pageLimit,
      dismissCookieBanner: body.dismissCookieBanner ? 1 : 0,
      createdAt: new Date(),
      nextScanAt: schedule === "on_deploy" ? null : new Date(addInterval(new Date(), schedule) || Date.now()),
    })
    .returning();
  return NextResponse.json(site, { status: 201 });
}
