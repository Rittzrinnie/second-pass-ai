import { rankSourceFiles, type SourceFile } from "@/lib/source-match";
import { githubToken, openGithubPullRequest } from "@/lib/fix/github";
import { createPullRequest } from "@/lib/fix/pull-request";
import { approvedIssues, branchFor, buildPrBody } from "@/lib/fix/pull-request";
import type { PullRequestRecord, Scan } from "@/lib/types";
import type { SiteRecord } from "@/lib/persist";

async function gh(path: string, token: string, init?: RequestInit) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "second-pass",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!response.ok) throw new Error(`GitHub ${response.status}`);
  return response.json();
}

async function loadCandidates(repo: string, token: string, issues: Scan["issues"]): Promise<SourceFile[]> {
  const meta = await gh(`/repos/${repo}`, token) as { default_branch: string };
  const ref = await gh(`/repos/${repo}/git/ref/heads/${meta.default_branch}`, token) as { object: { sha: string } };
  const tree = await gh(`/repos/${repo}/git/trees/${ref.object.sha}?recursive=1`, token) as {
    tree: { path: string; type: string }[];
  };
  const hints = issues.flatMap((issue) => `${issue.selector} ${issue.html}`.match(/[A-Za-z][\w-]{2,}/g) ?? []);
  const files = tree.tree
    .filter((item) => item.type === "blob" && /\.(tsx|jsx|html|css|vue|svelte)$/.test(item.path))
    .filter((item) => hints.some((hint) => item.path.toLowerCase().includes(hint.toLowerCase())))
    .slice(0, 20);
  const loaded: SourceFile[] = [];
  for (const file of files) {
    const payload = await gh(
      `/repos/${repo}/contents/${file.path.split("/").map(encodeURIComponent).join("/")}?ref=${meta.default_branch}`,
      token,
    ) as { content?: string; encoding?: string };
    if (payload.encoding === "base64" && payload.content) {
      loaded.push({ path: file.path, content: Buffer.from(payload.content, "base64").toString("utf8") });
    }
  }
  return loaded;
}

export async function openConnectedPullRequest(scan: Scan, site: SiteRecord): Promise<PullRequestRecord> {
  const approved = approvedIssues(scan.issues);
  if (!approved.length) throw new Error("Approve at least one fix before opening a pull request.");
  const repo = site.githubRepo || process.env.GITHUB_REPOSITORY || "";
  if (!repo) throw new Error("Connect a GitHub repository before opening a pull request.");
  if (process.env.GITHUB_INSTALLATION_ID == null && !site.githubInstallationId && !process.env.GITHUB_TOKEN) {
    const simulated = await createPullRequest({ scanId: scan.id, url: scan.url, issues: scan.issues });
    return { ...simulated, note: "GitHub App credentials are not configured. Nothing was pushed." };
  }
  if (site.githubInstallationId) process.env.GITHUB_INSTALLATION_ID = site.githubInstallationId;
  const token = await githubToken();
  const files = await loadCandidates(repo, token, approved);
  const edits = new Map<string, string>();
  const review: string[] = [];
  for (const issue of approved) {
    const version = issue.versions.find((item) => item.id === issue.approvedVersionId);
    if (!version) continue;
    const ranked = rankSourceFiles(files, issue);
    const best = ranked[0];
    const low = !best || best.confidence === "low" || issue.needsReview;
    if (!best || low || !files.find((file) => file.path === best.path)?.content.includes(version.before)) {
      review.push(
        `Needs human review (${issue.ruleId} on ${issue.selector}). Confidence is too low to edit a file automatically.\n\n${version.diff}`,
      );
      continue;
    }
    const current = edits.get(best.path) ?? files.find((file) => file.path === best.path)!.content;
    if (!current.includes(version.before)) {
      review.push(`Needs human review. Could not locate the original snippet in ${best.path}.\n\n${version.diff}`);
      continue;
    }
    edits.set(best.path, current.replace(version.before, version.after));
  }
  const branch = branchFor(scan.id);
  const body = `${buildPrBody(approved, scan.url)}\n\n${review.length ? `## Needs human review\n\n${review.join("\n\n")}` : "Every applied edit was a high-confidence match."}`;
  if (edits.size === 0) {
    const simulated = await createPullRequest({ scanId: scan.id, url: scan.url, issues: scan.issues });
    return {
      ...simulated,
      body,
      note: "No high-confidence file edit was found. Review the suggested diffs. Nothing was pushed to the default branch.",
    };
  }
  const url = await openGithubPullRequest({
    repository: repo,
    branch,
    base: process.env.GITHUB_BASE_BRANCH || "main",
    title: "Accessibility fixes from Second Pass",
    body,
    files: [...edits.entries()].map(([path, content]) => ({ path, content })),
  });
  return {
    createdAt: new Date().toISOString(),
    mode: "github",
    title: "Accessibility fixes from Second Pass",
    body,
    diff: [...edits.entries()].map(([path]) => path).join("\n"),
    url,
    branch,
    base: process.env.GITHUB_BASE_BRANCH || "main",
    files: [],
    approvedIssueIds: approved.map((issue) => issue.id),
    note: "Opened a pull request from the GitHub App. The default branch was not updated. Low-confidence fixes are listed for human review and were not applied.",
    previewHtml: null,
    previewCss: null,
  };
}
