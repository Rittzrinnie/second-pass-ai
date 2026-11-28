import { discoverUrls } from "@/lib/crawl";
import { explainFinding } from "@/lib/explain/explain";
import { patchIdFor, PATCHES } from "@/lib/fix/lindenmarkt";
import { issueId, shortId } from "@/lib/ids";
import { readExplanationCache, saveScan, touchSiteScan, writeExplanationCache } from "@/lib/persist";
import { scanUrl, type ScanOptions } from "@/lib/scanner/scan";
import { addInterval } from "@/lib/sites/schedule";
import { unifiedDiff } from "@/lib/text-diff";
import type { Explanation, FixVersion, Issue, RawFinding, Scan, Schedule } from "@/lib/types";

function proposedVersion(finding: RawFinding, patchKey: string | null, createdAt: string): FixVersion {
  const patch = patchKey ? PATCHES[patchKey] : null;
  const before = patch?.before ?? finding.html;
  const after =
    patch?.after ??
    `<!-- No automatic source rewrite for ${finding.ruleId}. Replace this element with an accessible equivalent. -->\n${finding.html}`;
  const language = patch?.language ?? "html";
  const filename = patch?.file ?? "snippet.html";
  return {
    id: "proposed",
    source: "proposed",
    origin: "fixture",
    createdAt,
    notes: null,
    summary:
      patch?.summary ??
      `Review “${finding.help}” and replace the element with markup that meets the cited WCAG criterion.`,
    before,
    after,
    diff: unifiedDiff(filename, before, after),
    language,
    patchId: patchKey,
  };
}

export async function performScan(input: {
  url: string;
  siteId?: string | null;
  workspaceId?: string | null;
  userId?: string | null;
  pageLimit?: number;
  schedule?: Schedule;
  kind?: string;
} & ScanOptions): Promise<Scan> {
  const createdAt = new Date().toISOString();
  const limit = Math.min(Math.max(input.pageLimit ?? 1, 1), 50);
  const pages = limit === 1 ? [input.url] : await discoverUrls(input.url, limit);
  const cache = await readExplanationCache().catch(() => ({} as Record<string, Explanation>));
  const issues: Issue[] = [];
  for (const pageUrl of pages) {
    const { findings, screenshots } = await scanUrl(pageUrl, input);
    const explanations = await Promise.all(findings.map((finding) => explainFinding(finding, cache)));
    findings.forEach((finding, index) => {
      const patchKey = patchIdFor(finding);
      const needsReview = !patchKey;
      issues.push({
        id: issueId(`${pageUrl}:${finding.ruleId}`, finding.selector),
        ruleId: finding.ruleId,
        source: finding.source,
        wcag: finding.wcag,
        severity: finding.severity,
        help: finding.help,
        description: finding.description,
        selector: finding.selector,
        html: finding.html,
        screenshot: screenshots[index] ?? null,
        explanation: explanations[index],
        versions: [proposedVersion(finding, patchKey, createdAt)],
        approvedVersionId: null,
        patchId: patchKey,
        pageUrl,
        confidence: needsReview ? "low" : "high",
        needsReview,
      });
    });
  }
  const scan: Scan = {
    id: shortId("scan"),
    siteId: input.siteId ?? null,
    url: input.url,
    createdAt,
    status: "complete",
    issues,
    pr: null,
  };
  await writeExplanationCache(cache).catch(() => undefined);
  await saveScan(scan, {
    workspaceId: input.workspaceId ?? null,
    userId: input.userId ?? null,
    kind: input.kind ?? (input.siteId ? "site" : "public"),
  });
  if (input.siteId && input.schedule) {
    const next = addInterval(new Date(createdAt), input.schedule);
    await touchSiteScan(input.siteId, new Date(createdAt), next ? new Date(next) : null);
  }
  return scan;
}
