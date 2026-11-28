import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { sites } from "@/db/schema";
import { userCanAccessSite } from "@/lib/persist";
import { verifyOwnership } from "@/lib/verify-site";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await ctx.params;
  const site = await userCanAccessSite(session.user.id, id);
  if (!site) return NextResponse.json({ error: "Site not found." }, { status: 404 });
  const result = await verifyOwnership(site.url, site.verificationToken);
  if (result.verified) {
    await db.update(sites).set({ verifiedAt: new Date() }).where(eq(sites.id, id));
  }
  return NextResponse.json(result);
}
