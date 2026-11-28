import { unifiedDiff } from "@/lib/text-diff";
import { DISCLAIMER_EN } from "@/lib/disclaimer";
import { formatCriterion } from "@/lib/wcag";
import type { Issue, PullRequestRecord, ShopFiles } from "@/lib/types";
import {
  DEMO_REPO_DIR,
  PATCHES,
  applyApprovedFixes,
  readShop,
} from "@/lib/fix/lindenmarkt";
import { openGithubPullRequest } from "@/lib/fix/github";
import { isLindenmarktDemo } from "@/lib/url-safety";
import { integrationStatus } from "@/lib/integrations";

export function branchFor(scanId: string): string {
  return `a11y/fixes-${scanId.replace(/[^a-z0-9]/gi, "").slice(0, 12) || "scan"}`;
}

export function approvedIssues(issues: Issue[]): Issue[] {
  return issues.filter((issue) => {
    if (!issue.approvedVersionId) return false;
    return issue.versions.some((version) => version.id === issue.approvedVersionId);
  });
}

export function buildPrBody(issues: Issue[], url: string): string {
  const lines = [
    DISCLAIMER_EN,
    "",
    `Scanned page: ${url}`,
    "",
    "A person approved each change below. Nothing in this pull request was applied to the live site.",
    "",
  ];
  for (const issue of issues) {
    const version = issue.versions.find((item) => item.id === issue.approvedVersionId);
    lines.push(`- ${issue.help} (${issue.wcag.map(formatCriterion).join(", ") || issue.ruleId})`);
    if (version?.summary) lines.push(`  ${version.summary}`);
    if (version?.notes) lines.push(`  Reviewer notes: ${version.notes}`);
  }
  return lines.join("\n");
}

function fileDiff(path: string, before: string, after: string) {
  if (before === after) return null;
  return { path, diff: unifiedDiff(path, before, after) };
}

export async function createPullRequest(input: {
  scanId: string;
  url: string;
  issues: Issue[];
  fetchImpl?: typeof fetch;
  /** Never contact GitHub, even when credentials are configured. Used for anonymous scans. */
  simulateOnly?: boolean;
}): Promise<PullRequestRecord> {
  const approved = approvedIssues(input.issues);
  if (approved.length === 0) {
    throw new Error("Approve at least one fix before opening a pull request.");
  }
  const linden = isLindenmarktDemo(input.url);
  const original = linden ? readShop(DEMO_REPO_DIR) : { html: "", css: "" };
  const patched: ShopFiles = linden ? applyApprovedFixes(original, approved) : original;
  const files = linden
    ? [
        fileDiff("demo-repo/lindenmarkt/src/checkout.html", original.html, patched.html),
        fileDiff("demo-repo/lindenmarkt/src/checkout.css", original.css, patched.css),
      ].filter((file): file is { path: string; diff: string } => Boolean(file))
    : [];

  const snippetDiffs = approved
    .filter((issue) => !linden || !issue.patchId)
    .map((issue) => {
      const version = issue.versions.find((item) => item.id === issue.approvedVersionId)!;
      const file = issue.patchId ? PATCHES[issue.patchId]?.file ?? "snippet.txt" : "snippet.txt";
      return { path: file, diff: version.diff };
    });

  const allFiles = [...files, ...snippetDiffs];
  const title = "Accessibility fixes from Second Pass";
  const body = buildPrBody(approved, input.url);
  const branch = branchFor(input.scanId);
  const base = process.env.GITHUB_BASE_BRANCH || "main";
  const diff = allFiles.map((file) => `diff --git a/${file.path} b/${file.path}\n${file.diff}`).join("\n");
  const status = integrationStatus();
  let mode: PullRequestRecord["mode"] = "simulated";
  let url: string | null = null;
  let note =
    "No GitHub credentials. This pull request is simulated. Nothing was pushed, and the live shop was not changed.";

  if (status.github && !input.simulateOnly && (files.length > 0 || !linden)) {
    try {
      const remoteFiles = files.map((file) => ({
        path: file.path,
        content: file.path.endsWith(".css") ? patched.css : patched.html,
      }));
      if (remoteFiles.length === 0) {
        note =
          "GitHub is connected, but this scan has no located source file to commit. The diff below is the review patch.";
      } else {
        url = await openGithubPullRequest({
          repository: process.env.GITHUB_REPOSITORY || "",
          branch,
          base,
          title,
          body,
          files: remoteFiles,
          fetchImpl: input.fetchImpl,
        });
        mode = "github";
        note = "Opened a pull request on the branch below. The base branch was not updated.";
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "GitHub request failed";
      note = `GitHub pull request was not opened (${message.replace(/gh[pousr]_\S+/gi, "[token]")}). The diff below is ready to review. Nothing was pushed to the base branch.`;
    }
  }

  return {
    createdAt: new Date().toISOString(),
    mode,
    title,
    body,
    diff,
    url,
    branch,
    base,
    files: allFiles,
    approvedIssueIds: approved.map((issue) => issue.id),
    note,
    previewHtml: linden ? patched.html : null,
    previewCss: linden ? patched.css : null,
  };
}
