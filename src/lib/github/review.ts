import { analyzeCode } from "@/lib/code-check/analyze";
import { githubToken } from "@/lib/fix/github";
import { previousRepoPatterns, recordRepoCheck } from "@/lib/persist";

export function addedLines(patch: string): Set<number> {
  const lines = new Set<number>();
  let current = 0;
  for (const line of patch.split("\n")) {
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(line);
    if (hunk) {
      current = Number(hunk[1]);
      continue;
    }
    if (line.startsWith("+") && !line.startsWith("+++")) {
      lines.add(current);
      current += 1;
    } else if (!line.startsWith("-")) {
      current += 1;
    }
  }
  return lines;
}

export function findingsOnPatch(code: string, patch: string, filename: string) {
  const added = addedLines(patch);
  return analyzeCode(code, filename).filter((finding) => added.has(finding.line));
}

export async function reviewPullRequest(input: {
  repo: string;
  number: number;
  workspaceId?: string | null;
  installationId?: string | null;
}) {
  const token = await githubToken(fetch, input.installationId ?? null);
  const pr = (await githubFetch(token, `/repos/${input.repo}/pulls/${input.number}`)) as {
    head: { sha: string };
  };
  const files = (await githubFetch(token, `/repos/${input.repo}/pulls/${input.number}/files`)) as {
    filename: string;
    patch?: string;
    status: string;
  }[];
  const comments: { path: string; line: number; body: string; key: string }[] = [];
  for (const file of files) {
    if (!file.patch || !/\.(jsx|tsx|js|ts|html|css)$/.test(file.filename)) continue;
    const payload = (await githubFetch(
      token,
      `/repos/${input.repo}/contents/${file.filename.split("/").map(encodeURIComponent).join("/")}?ref=${pr.head.sha}`,
    )) as { content?: string };
    const code = Buffer.from(payload.content || "", "base64").toString("utf8");
    for (const finding of findingsOnPatch(code, file.patch, file.filename)) {
      comments.push({
        path: file.filename,
        line: finding.line,
        key: `${finding.ruleId}:${file.filename}`,
        body: `**${finding.severity}** ${finding.message}\n\nWCAG ${finding.wcag.join(", ") || "see help"}.\n\nThis is an automated screening, not a legal assessment or a BFSG conformity certificate.`,
      });
    }
  }
  const keys = comments.map((comment) => comment.key);
  const previous = await previousRepoPatterns(input.repo).catch(() => [] as string[]);
  const prev = new Set(previous);
  const curr = new Set(keys);
  const introduced = keys.filter((key) => !prev.has(key));
  const fixed = previous.filter((key) => !curr.has(key));
  const recurring = keys.filter((key) => prev.has(key));
  await recordRepoCheck({
    workspaceId: input.workspaceId ?? null,
    repo: input.repo,
    prNumber: input.number,
    sha: pr.head.sha,
    introduced: introduced.length,
    fixed: fixed.length,
    recurring: recurring.length,
    patterns: [...curr],
  }).catch(() => undefined);
  if (comments.length) {
    await githubFetch(token, `/repos/${input.repo}/pulls/${input.number}/reviews`, {
      method: "POST",
      body: JSON.stringify({
        commit_id: pr.head.sha,
        event: "COMMENT",
        body: "Second Pass found accessibility issues in this pull request. Automated checks find only part of all issues.",
        comments: comments.map((comment) => ({
          path: comment.path,
          line: comment.line,
          side: "RIGHT",
          body: comment.body,
        })),
      }),
    });
  }
  return { comments: comments.length, introduced: introduced.length, fixed: fixed.length, recurring: recurring.length };
}

async function githubFetch(token: string, path: string, init?: RequestInit) {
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
