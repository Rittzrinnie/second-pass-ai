import { createSign } from "crypto";

const PROTECTED = new Set(["main", "master", "trunk", "production", "gh-pages", "develop", "release"]);

export function assertSafeBranch(name: string) {
  const bare = name.replace(/^refs\/heads\//, "");
  if (PROTECTED.has(bare.toLowerCase())) {
    throw new Error(`Refusing to push to ${bare}. Fixes only open a pull request.`);
  }
  if (!/^a11y\/fixes-[a-z0-9]+$/i.test(bare)) {
    throw new Error("Refusing to push to a branch outside a11y/fixes-.");
  }
}

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

export function githubAppJwt(env: NodeJS.ProcessEnv = process.env): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({ iat: now - 60, exp: now + 540, iss: env.GITHUB_APP_ID }),
  );
  const key = (env.GITHUB_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${payload}`);
  signer.end();
  return `${header}.${payload}.${signer.sign(key).toString("base64url")}`;
}

export async function githubToken(
  fetchImpl: typeof fetch = fetch,
  installationId: string | null = null,
): Promise<string> {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  // Per-request installation id; never written back to process.env.
  const installation = installationId || process.env.GITHUB_INSTALLATION_ID;
  if (!process.env.GITHUB_APP_ID || !process.env.GITHUB_PRIVATE_KEY || !installation) {
    throw new Error("GitHub credentials are not configured.");
  }
  const response = await fetchImpl(
    `https://api.github.com/app/installations/${encodeURIComponent(installation)}/access_tokens`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${githubAppJwt()}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "second-pass",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );
  if (!response.ok) throw new Error(`GitHub App token request failed (${response.status}).`);
  const data = (await response.json()) as { token?: string };
  if (!data.token) throw new Error("GitHub App token response had no token.");
  return data.token;
}

type GhOptions = { fetchImpl?: typeof fetch; token?: string };

async function gh<T>(path: string, init: RequestInit, options: GhOptions): Promise<T> {
  const token = options.token ?? (await githubToken(options.fetchImpl));
  const response = await (options.fetchImpl ?? fetch)(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "second-pass",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub ${response.status}: ${text.slice(0, 240)}`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export type GithubFile = { path: string; content: string };

export async function openGithubPullRequest(input: {
  repository: string;
  branch: string;
  base: string;
  title: string;
  body: string;
  files: GithubFile[];
  fetchImpl?: typeof fetch;
}): Promise<string> {
  assertSafeBranch(input.branch);
  if (input.branch === input.base) {
    throw new Error("Refusing to push to the base branch.");
  }
  const options = { fetchImpl: input.fetchImpl };
  const [owner] = input.repository.split("/");
  const repo = await gh<{ default_branch: string }>(`/repos/${input.repository}`, { method: "GET" }, options);
  const base = input.base || repo.default_branch;
  if (PROTECTED.has(input.branch.toLowerCase())) {
    throw new Error("Refusing to push to a protected branch.");
  }
  const ref = await gh<{ object: { sha: string } }>(
    `/repos/${input.repository}/git/ref/heads/${encodeURIComponent(base)}`,
    { method: "GET" },
    options,
  );
  const headRef = `refs/heads/${input.branch}`;
  const existing = await gh<{ object?: { sha: string } }>(
    `/repos/${input.repository}/git/ref/heads/${encodeURIComponent(input.branch)}`,
    { method: "GET" },
    options,
  ).catch(() => null);
  if (!existing) {
    await gh(`/repos/${input.repository}/git/refs`, {
      method: "POST",
      body: JSON.stringify({ ref: headRef, sha: ref.object.sha }),
    }, options);
  }
  for (const file of input.files) {
    const current = await gh<{ sha?: string }>(
      `/repos/${input.repository}/contents/${file.path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(input.branch)}`,
      { method: "GET" },
      options,
    ).catch(() => null);
    await gh(`/repos/${input.repository}/contents/${file.path.split("/").map(encodeURIComponent).join("/")}`, {
      method: "PUT",
      body: JSON.stringify({
        message: `Fix accessibility issues from Second Pass`,
        content: Buffer.from(file.content, "utf8").toString("base64"),
        branch: input.branch,
        ...(current?.sha ? { sha: current.sha } : {}),
      }),
    }, options);
  }
  const existingPr = await gh<{ html_url: string }[]>(
    `/repos/${input.repository}/pulls?head=${encodeURIComponent(`${owner}:${input.branch}`)}&state=open`,
    { method: "GET" },
    options,
  );
  if (existingPr[0]?.html_url) return existingPr[0].html_url;
  const created = await gh<{ html_url: string }>(`/repos/${input.repository}/pulls`, {
    method: "POST",
    body: JSON.stringify({
      title: input.title,
      head: input.branch,
      base,
      body: input.body,
    }),
  }, options);
  return created.html_url;
}
