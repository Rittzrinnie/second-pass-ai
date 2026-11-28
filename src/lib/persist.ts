import { and, desc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  explanationCache,
  fixVersions,
  invites,
  issues,
  memberships,
  repoChecks,
  scanPages,
  scans,
  sites,
  workspaces,
} from "@/db/schema";
import { shortId } from "@/lib/ids";
import { retentionExpiry } from "@/lib/retention";
import type { Explanation, Issue, PullRequestRecord, Scan, Schedule } from "@/lib/types";

type SiteRow = typeof sites.$inferSelect;

export type SiteRecord = {
  id: string;
  workspaceId: string;
  name: string;
  url: string;
  schedule: Schedule;
  verificationToken: string;
  verifiedAt: string | null;
  githubRepo: string | null;
  githubInstallationId: string | null;
  pageLimit: number;
  dismissCookieBanner: boolean;
  authCookie: string | null;
  authHeader: string | null;
  createdAt: string;
  lastScanAt: string | null;
  nextScanAt: string | null;
};

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function mapSite(row: SiteRow): SiteRecord {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    url: row.url,
    schedule: row.schedule as Schedule,
    verificationToken: row.verificationToken,
    verifiedAt: iso(row.verifiedAt),
    githubRepo: row.githubRepo,
    githubInstallationId: row.githubInstallationId,
    pageLimit: row.pageLimit,
    dismissCookieBanner: row.dismissCookieBanner === 1,
    authCookie: row.authCookie,
    authHeader: row.authHeader,
    createdAt: row.createdAt.toISOString(),
    lastScanAt: iso(row.lastScanAt),
    nextScanAt: iso(row.nextScanAt),
  };
}

export async function ensureWorkspace(user: { id: string; email?: string | null; name?: string | null }) {
  const existing = await db
    .select()
    .from(memberships)
    .where(eq(memberships.userId, user.id))
    .limit(1);
  if (existing[0]) {
    const workspace = await db.select().from(workspaces).where(eq(workspaces.id, existing[0].workspaceId)).limit(1);
    return workspace[0];
  }
  const pending = user.email
    ? await db.select().from(invites).where(eq(invites.email, user.email.toLowerCase()))
    : [];
  if (pending[0]) {
    await db.insert(memberships).values({
      workspaceId: pending[0].workspaceId,
      userId: user.id,
      role: pending[0].role,
    });
    await db.delete(invites).where(eq(invites.id, pending[0].id));
    const workspace = await db.select().from(workspaces).where(eq(workspaces.id, pending[0].workspaceId)).limit(1);
    return workspace[0];
  }
  const id = shortId("ws");
  const [workspace] = await db
    .insert(workspaces)
    .values({
      id,
      name: user.name ? `${user.name}'s workspace` : "Workspace",
      notifyEmail: user.email ?? null,
      createdAt: new Date(),
    })
    .returning();
  await db.insert(memberships).values({ workspaceId: id, userId: user.id, role: "owner" });
  return workspace;
}

export async function workspaceForUser(userId: string) {
  const membership = await db.select().from(memberships).where(eq(memberships.userId, userId)).limit(1);
  if (!membership[0]) return null;
  const rows = await db.select().from(workspaces).where(eq(workspaces.id, membership[0].workspaceId)).limit(1);
  return rows[0] ? { ...rows[0], role: membership[0].role } : null;
}

export async function listSites(workspaceId: string): Promise<SiteRecord[]> {
  const rows = await db.select().from(sites).where(eq(sites.workspaceId, workspaceId)).orderBy(desc(sites.createdAt));
  return rows.map(mapSite);
}

export async function getSite(id: string): Promise<SiteRecord | null> {
  const rows = await db.select().from(sites).where(eq(sites.id, id)).limit(1);
  return rows[0] ? mapSite(rows[0]) : null;
}

export async function userCanAccessSite(userId: string, siteId: string) {
  const site = await getSite(siteId);
  if (!site) return null;
  const membership = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.workspaceId, site.workspaceId)))
    .limit(1);
  return membership[0] ? { ...site, role: membership[0].role } : null;
}

/**
 * Issue ids are a hash of rule and selector, so the same finding has the same id in every scan
 * (that is what scan-to-scan diffs compare). The issue table's primary key is global, so rows are
 * stored as "<scanId>_<issueId>"; otherwise a second scan of the same page fails on a duplicate key.
 * Rows written before this change use the bare issue id and are still read and updated.
 */
function issueRowId(scanId: string, issueId: string) {
  return `${scanId}_${issueId}`;
}

function appIssueId(scanId: string, rowId: string) {
  return rowId.startsWith(`${scanId}_`) ? rowId.slice(scanId.length + 1) : rowId;
}

async function findIssueRowId(scanId: string, issueId: string): Promise<string | null> {
  const rows = await db
    .select({ id: issues.id })
    .from(issues)
    .where(and(eq(issues.scanId, scanId), or(eq(issues.id, issueRowId(scanId, issueId)), eq(issues.id, issueId))))
    .limit(1);
  return rows[0]?.id ?? null;
}

export async function saveScan(scan: Scan, meta: { workspaceId: string | null; userId: string | null; kind: string }) {
  await db.insert(scans).values({
    id: scan.id,
    workspaceId: meta.workspaceId,
    siteId: scan.siteId,
    userId: meta.userId,
    url: scan.url,
    status: scan.status,
    kind: meta.kind,
    createdAt: new Date(scan.createdAt),
    error: scan.error ?? null,
    pr: scan.pr,
    expiresAt: scan.expiresAt ? new Date(scan.expiresAt) : retentionExpiry(new Date(scan.createdAt)),
    tokensUsed: scan.tokensUsed ?? 0,
    reportDownloads: 0,
    scope: scan.scope ?? "page",
  });
  const pages = new Map<string, number>();
  for (const issue of scan.issues) {
    const page = issue.pageUrl || scan.url;
    pages.set(page, (pages.get(page) ?? 0) + 1);
  }
  if (pages.size === 0) pages.set(scan.url, 0);
  await db.insert(scanPages).values(
    [...pages.entries()].map(([url, issueCount]) => ({
      id: shortId("page"),
      scanId: scan.id,
      url,
      issueCount,
    })),
  );
  for (const issue of scan.issues) {
    const rowId = issueRowId(scan.id, issue.id);
    await db.insert(issues).values({
      id: rowId,
      scanId: scan.id,
      pageUrl: issue.pageUrl || scan.url,
      ruleId: issue.ruleId,
      source: issue.source,
      wcag: issue.wcag,
      severity: issue.severity,
      help: issue.help,
      description: issue.description,
      selector: issue.selector,
      html: issue.html,
      screenshot: issue.screenshot,
      explanation: issue.explanation,
      approvedVersionId: issue.approvedVersionId,
      patchId: issue.patchId,
      confidence: issue.confidence ?? "high",
      needsReview: issue.needsReview ? 1 : 0,
    });
    if (issue.versions.length) {
      await db.insert(fixVersions).values(
        issue.versions.map((version) => ({
          id: `${rowId}_${version.id}`,
          issueId: rowId,
          source: version.source,
          origin: version.origin,
          createdAt: new Date(version.createdAt),
          notes: version.notes,
          summary: version.summary,
          before: version.before,
          after: version.after,
          diff: version.diff,
          language: version.language,
          patchId: version.patchId,
          warning: version.warning ?? null,
        })),
      );
    }
  }
}

export async function getScan(id: string): Promise<Scan | null> {
  const rows = await db.select().from(scans).where(eq(scans.id, id)).limit(1);
  const scan = rows[0];
  if (!scan) return null;
  const issueRows = await db.select().from(issues).where(eq(issues.scanId, id));
  const versionRows = issueRows.length
    ? await db.select().from(fixVersions).where(inArray(fixVersions.issueId, issueRows.map((issue) => issue.id)))
    : [];
  const mapped: Issue[] = issueRows.map((issue) => ({
    id: appIssueId(id, issue.id),
    ruleId: issue.ruleId,
    source: issue.source as Issue["source"],
    wcag: issue.wcag as string[],
    severity: issue.severity as Issue["severity"],
    help: issue.help,
    description: issue.description,
    selector: issue.selector,
    html: issue.html,
    screenshot: issue.screenshot,
    explanation: issue.explanation as Explanation,
    versions: versionRows
      .filter((version) => version.issueId === issue.id)
      .map((version) => ({
        id: version.id.replace(`${issue.id}_`, ""),
        source: version.source as "proposed" | "revised",
        origin: version.origin as "fixture" | "grok",
        createdAt: version.createdAt.toISOString(),
        notes: version.notes,
        summary: version.summary,
        before: version.before,
        after: version.after,
        diff: version.diff,
        language: version.language as "html" | "css" | "tsx",
        patchId: version.patchId,
        warning: version.warning ?? undefined,
      })),
    approvedVersionId: issue.approvedVersionId
      ? issue.approvedVersionId.replace(`${issue.id}_`, "")
      : null,
    patchId: issue.patchId,
    pageUrl: issue.pageUrl,
    confidence: issue.confidence as "high" | "low",
    needsReview: issue.needsReview === 1,
  }));
  return {
    id: scan.id,
    siteId: scan.siteId,
    url: scan.url,
    createdAt: scan.createdAt.toISOString(),
    status: scan.status as Scan["status"],
    error: scan.error ?? undefined,
    issues: mapped,
    pr: (scan.pr as PullRequestRecord | null) ?? null,
    expiresAt: scan.expiresAt ? scan.expiresAt.toISOString() : null,
    tokensUsed: scan.tokensUsed,
    reportDownloads: scan.reportDownloads,
    scope: scan.scope as Scan["scope"],
  };
}

/** Counts one report download (HTML or PDF). */
export async function countReportDownload(scanId: string) {
  await db
    .update(scans)
    .set({ reportDownloads: sql`${scans.reportDownloads} + 1` })
    .where(eq(scans.id, scanId));
}

/** Adds AI tokens used after the scan, for example by a revision. */
export async function addScanTokens(scanId: string, tokens: number) {
  if (tokens <= 0) return;
  await db
    .update(scans)
    .set({ tokensUsed: sql`${scans.tokensUsed} + ${tokens}` })
    .where(eq(scans.id, scanId));
}

/** Deletes scans past their retention date. Pages, issues and fix versions go with them (ON DELETE CASCADE). */
export async function deleteExpiredScans(now = new Date()): Promise<number> {
  const deleted = await db.delete(scans).where(lte(scans.expiresAt, now)).returning({ id: scans.id });
  return deleted.length;
}

export async function updateIssue(scanId: string, issueId: string, patch: Partial<typeof issues.$inferInsert>) {
  const rowId = await findIssueRowId(scanId, issueId);
  if (!rowId) return;
  await db.update(issues).set(patch).where(and(eq(issues.id, rowId), eq(issues.scanId, scanId)));
}

export async function replaceIssueVersions(scanId: string, issueId: string, versions: Issue["versions"]) {
  const rowId = await findIssueRowId(scanId, issueId);
  if (!rowId) return;
  await db.delete(fixVersions).where(eq(fixVersions.issueId, rowId));
  if (!versions.length) return;
  await db.insert(fixVersions).values(
    versions.map((version) => ({
      id: `${rowId}_${version.id}`,
      issueId: rowId,
      source: version.source,
      origin: version.origin,
      createdAt: new Date(version.createdAt),
      notes: version.notes,
      summary: version.summary,
      before: version.before,
      after: version.after,
      diff: version.diff,
      language: version.language,
      patchId: version.patchId,
      warning: version.warning ?? null,
    })),
  );
}

export async function savePullRequest(scanId: string, pr: PullRequestRecord) {
  await db.update(scans).set({ pr }).where(eq(scans.id, scanId));
}

export async function readExplanationCache(): Promise<Record<string, Explanation>> {
  const rows = await db.select().from(explanationCache);
  return Object.fromEntries(rows.map((row) => [row.key, row.payload as Explanation]));
}

export async function writeExplanationCache(cache: Record<string, Explanation>) {
  const entries = Object.entries(cache);
  for (const [key, payload] of entries) {
    await db
      .insert(explanationCache)
      .values({ key, payload })
      .onConflictDoUpdate({ target: explanationCache.key, set: { payload } });
  }
}

export async function listWorkspaceScans(workspaceId: string) {
  // Expired scans are hidden at once, even before the daily cleanup deletes them.
  return db
    .select()
    .from(scans)
    .where(and(eq(scans.workspaceId, workspaceId), sql`(${scans.expiresAt} is null or ${scans.expiresAt} > now())`))
    .orderBy(desc(scans.createdAt));
}

export async function dueSites(now: Date) {
  const rows = await db.select().from(sites);
  return rows
    .map(mapSite)
    .filter((site) => site.verifiedAt && site.schedule !== "on_deploy" && site.nextScanAt && new Date(site.nextScanAt) <= now);
}

export async function touchSiteScan(siteId: string, when: Date, next: Date | null) {
  await db.update(sites).set({ lastScanAt: when, nextScanAt: next }).where(eq(sites.id, siteId));
}

export async function recordRepoCheck(input: {
  workspaceId: string | null;
  repo: string;
  prNumber: number;
  sha: string;
  introduced: number;
  fixed: number;
  recurring: number;
  patterns: string[];
}) {
  await db.insert(repoChecks).values({
    id: shortId("rq"),
    workspaceId: input.workspaceId,
    repo: input.repo,
    prNumber: input.prNumber,
    sha: input.sha,
    introduced: input.introduced,
    fixed: input.fixed,
    recurring: input.recurring,
    patterns: input.patterns,
    createdAt: new Date(),
  });
}

export async function previousRepoPatterns(repo: string) {
  const rows = await db.select().from(repoChecks).where(eq(repoChecks.repo, repo)).orderBy(desc(repoChecks.createdAt)).limit(1);
  return (rows[0]?.patterns as string[] | undefined) ?? [];
}

export async function repoQuality(repo: string) {
  return db.select().from(repoChecks).where(eq(repoChecks.repo, repo)).orderBy(desc(repoChecks.createdAt)).limit(20);
}
