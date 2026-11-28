import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { sites } from "@/db/schema";
import { userCanAccessSite } from "@/lib/persist";
import { roleAllows } from "@/lib/access";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await ctx.params;
  const site = await userCanAccessSite(session.user.id, id);
  if (!site) return NextResponse.json({ error: "Site not found." }, { status: 404 });
  if (!roleAllows(site.role, "delete")) {
    return NextResponse.json({ error: "Only a workspace owner can delete a site." }, { status: 403 });
  }
  await db.delete(sites).where(eq(sites.id, id));
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await ctx.params;
  const site = await userCanAccessSite(session.user.id, id);
  if (!site) return NextResponse.json({ error: "Site not found." }, { status: 404 });
  if (!roleAllows(site.role, "edit")) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const body = (await req.json()) as {
    githubRepo?: string;
    authCookie?: string;
    authHeader?: string;
    dismissCookieBanner?: boolean;
    pageLimit?: number;
  };
  await db
    .update(sites)
    .set({
      githubRepo: body.githubRepo?.trim() || site.githubRepo,
      authCookie: body.authCookie ?? site.authCookie,
      authHeader: body.authHeader ?? site.authHeader,
      dismissCookieBanner: body.dismissCookieBanner === undefined ? (site.dismissCookieBanner ? 1 : 0) : body.dismissCookieBanner ? 1 : 0,
      pageLimit: body.pageLimit ? Math.min(Math.max(body.pageLimit, 1), 50) : site.pageLimit,
    })
    .where(eq(sites.id, id));
  return NextResponse.json({ ok: true });
}
