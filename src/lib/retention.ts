/** How long scan results and reports are kept. Must match the privacy policy before launch. */
export const RETENTION_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export function retentionExpiry(createdAt: Date, days = RETENTION_DAYS): Date {
  return new Date(createdAt.getTime() + days * DAY_MS);
}

export function isExpired(expiresAt: Date | string | null | undefined, now = new Date()): boolean {
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() <= now.getTime();
}

/** Whole days left before deletion, never below 0. */
export function daysLeft(expiresAt: Date | string, now = new Date()): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / DAY_MS));
}

export const EXPIRED_MESSAGE = `These results expired after ${RETENTION_DAYS} days and are no longer stored. Run the evaluation again to see current results.`;
