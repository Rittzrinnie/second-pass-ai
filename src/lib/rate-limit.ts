import { eq } from "drizzle-orm";
import { db } from "@/db";
import { apiTokens, rateLimits } from "@/db/schema";
import { createHash } from "crypto";

export async function consumeRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const now = new Date();
  const rows = await db.select().from(rateLimits).where(eq(rateLimits.key, key)).limit(1);
  const current = rows[0];
  if (!current || now.getTime() - current.windowStart.getTime() > windowMs) {
    await db
      .insert(rateLimits)
      .values({ key, windowStart: now, count: 1 })
      .onConflictDoUpdate({ target: rateLimits.key, set: { windowStart: now, count: 1 } });
    return true;
  }
  if (current.count >= limit) return false;
  await db.update(rateLimits).set({ count: current.count + 1 }).where(eq(rateLimits.key, key));
  return true;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function workspaceForToken(token: string) {
  const rows = await db.select().from(apiTokens).where(eq(apiTokens.tokenHash, hashToken(token))).limit(1);
  return rows[0]?.workspaceId ?? null;
}
