import type { Schedule, Site } from "@/lib/types";

export function addInterval(from: Date, schedule: Schedule): string | null {
  if (schedule === "on_deploy") return null;
  const next = new Date(from.getTime());
  next.setUTCDate(next.getUTCDate() + (schedule === "daily" ? 1 : 7));
  return next.toISOString();
}

export function isDue(site: Pick<Site, "schedule" | "nextScanAt">, now: Date): boolean {
  if (site.schedule === "on_deploy") return false;
  if (!site.nextScanAt) return true;
  return new Date(site.nextScanAt).getTime() <= now.getTime();
}

export function cronAuthorized(
  authHeader: string | null,
  env: { secret?: string; nodeEnv?: string },
): boolean {
  if (!env.secret) return env.nodeEnv !== "production";
  return authHeader === `Bearer ${env.secret}`;
}
