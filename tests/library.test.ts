import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DISCLAIMER_DE, DISCLAIMER_EN } from "../src/lib/disclaimer.ts";
import { fixtureExplanation } from "../src/lib/explain/fixtures.ts";
import { explainFinding } from "../src/lib/explain/explain.ts";
import {
  DEMO_FIXED_DIR,
  DEMO_REPO_DIR,
  PATCHES,
  applyApprovedFixes,
  readShop,
} from "../src/lib/fix/lindenmarkt.ts";
import { appendRevision, createRevision } from "../src/lib/fix/revise.ts";
import { assertSafeBranch } from "../src/lib/fix/github.ts";
import { createPullRequest } from "../src/lib/fix/pull-request.ts";
import { reportHtml } from "../src/lib/report/render.ts";
import { diffIssues } from "../src/lib/sites/scan-diff.ts";
import { cronAuthorized, isDue } from "../src/lib/sites/schedule.ts";
import type { Issue, Scan } from "../src/lib/types.ts";
import { resolveScanUrl } from "../src/lib/url-safety.ts";

function issue(patchId: string, approved: boolean): Issue {
  const patch = PATCHES[patchId];
  const version = {
    id: "proposed",
    source: "proposed" as const,
    origin: "fixture" as const,
    createdAt: "2026-11-28T00:00:00.000Z",
    notes: null,
    summary: patch.summary,
    before: patch.before,
    after: patch.after,
    diff: "diff",
    language: patch.language,
    patchId,
  };
  return {
    id: patchId,
    ruleId: patchId,
    source: "custom",
    wcag: ["1.1.1"],
    severity: "serious",
    help: patch.summary,
    description: patch.summary,
    selector: patchId,
    html: patch.before,
    screenshot: null,
    explanation: fixtureExplanation({
      ruleId: "label",
      help: "label",
      description: "label",
      html: "",
    }),
    versions: [version],
    approvedVersionId: approved ? "proposed" : null,
    patchId,
  };
}

describe("fixes and review gate", () => {
  const broken = readShop(DEMO_REPO_DIR);
  const fixed = readShop(DEMO_FIXED_DIR);

  it("applies every proposed Lindenmarkt fix to the repaired source", () => {
    const all = Object.keys(PATCHES).map((id) => issue(id, true));
    const result = applyApprovedFixes(broken, all);
    assert.equal(result.html, fixed.html);
    assert.equal(result.css, fixed.css);
  });

  it("leaves unapproved fixes out of the patch", () => {
    const result = applyApprovedFixes(broken, [issue("product-alt", true), issue("email-label", false)]);
    assert.match(result.html, /alt="Glass jar of linden honey with a cloth cover"/);
    assert.match(result.html, /placeholder="Email"/);
    assert.doesNotMatch(result.html, /<label for="email">/);
  });

  it("refuses a pull request when nothing is approved", async () => {
    await assert.rejects(
      () => createPullRequest({ scanId: "scan_test", url: "https://example.com", issues: [issue("product-alt", false)] }),
      /Approve at least one fix/,
    );
  });

  it("simulates a pull request without GitHub credentials", async () => {
    const previous = process.env.GITHUB_TOKEN;
    const repo = process.env.GITHUB_REPOSITORY;
    delete process.env.GITHUB_TOKEN;
    delete process.env.GITHUB_REPOSITORY;
    delete process.env.GITHUB_APP_ID;
    try {
      const pr = await createPullRequest({
        scanId: "scan_test",
        url: "http://127.0.0.1:3847/demo/lindenmarkt",
        issues: [issue("product-alt", true)],
      });
      assert.equal(pr.mode, "simulated");
      assert.equal(pr.url, null);
      assert.match(pr.branch, /^a11y\/fixes-/);
      assert.match(pr.diff, /Glass jar of linden honey/);
      assert.match(pr.body, /does not certify conformance and is not legal advice/);
    } finally {
      if (previous) process.env.GITHUB_TOKEN = previous;
      if (repo) process.env.GITHUB_REPOSITORY = repo;
    }
  });

  it("refuses to push to a protected branch", () => {
    assert.throws(() => assertSafeBranch("main"), /Refusing to push/);
    assert.throws(() => assertSafeBranch("refs/heads/master"), /Refusing to push/);
    assert.doesNotThrow(() => assertSafeBranch("a11y/fixes-abc123"));
  });

  it("adds a revision without approving it", async () => {
    delete process.env.XAI_API_KEY;
    const original = issue("email-label", false);
    const revision = await createRevision(original, "Use a visible label and mention the stall.");
    const next = appendRevision(original, revision);
    assert.equal(next.approvedVersionId, null);
    assert.equal(next.versions.length, 2);
    assert.match(next.versions[1].diff, /Reviewer:/);
    assert.equal(next.versions[1].source, "revised");
  });
});

describe("explanations", () => {
  const finding = {
    ruleId: "label",
    help: "Form elements must have labels",
    description: "Ensures every form element has a label",
    html: '<input placeholder="Email" />',
    selector: 'input[name="email"]',
    wcag: ["4.1.2"],
  };

  it("uses stored fixtures when no key is set", async () => {
    delete process.env.XAI_API_KEY;
    const explanation = await explainFinding(finding, {});
    assert.equal(explanation.origin, "fixture");
    assert.match(explanation.en.why, /BFSG/);
    assert.match(explanation.de.why, /BFSG/);
  });

  it("uses Grok when a key is set and falls back if the call fails", async () => {
    process.env.XAI_API_KEY = "test-key";
    try {
      const ok = await explainFinding(finding, {}, {
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      en: { what: "Missing label", who: "Screen reader users", why: "BFSG requires a name" },
                      de: { what: "Beschriftung fehlt", who: "Screenreader", why: "Das BFSG verlangt einen Namen" },
                    }),
                  },
                },
              ],
            }),
            { status: 200 },
          ),
      });
      assert.equal(ok.origin, "grok");
      assert.equal(ok.en.what, "Missing label");
      const failed = await explainFinding(
        { ...finding, selector: "other" },
        {},
        { fetchImpl: async () => new Response("no", { status: 500 }) },
      );
      assert.equal(failed.origin, "fixture");
      assert.match(failed.warning ?? "", /Grok was unavailable/);
    } finally {
      delete process.env.XAI_API_KEY;
    }
  });
});

describe("schedules, diffs, and the report", () => {
  it("selects due sites and protects the cron route", () => {
    assert.equal(isDue({ schedule: "on_deploy", nextScanAt: null }, new Date()), false);
    assert.equal(isDue({ schedule: "daily", nextScanAt: "2020-01-01T00:00:00.000Z" }, new Date("2026-01-01")), true);
    assert.equal(isDue({ schedule: "weekly", nextScanAt: "2999-01-01T00:00:00.000Z" }, new Date("2026-01-01")), false);
    assert.equal(cronAuthorized(null, { nodeEnv: "development" }), true);
    assert.equal(cronAuthorized(null, { nodeEnv: "production" }), false);
    assert.equal(cronAuthorized("Bearer secret", { secret: "secret", nodeEnv: "production" }), true);
  });

  it("diffs new, fixed, and returning issues", () => {
    const previous = [
      { ruleId: "label", selector: "input[name=email]" },
      { ruleId: "label", selector: "input[name=card]" },
    ];
    const current = [
      { ruleId: "label", selector: "input[name=card]" },
      { ruleId: "image-alt", selector: "img" },
    ];
    const diff = diffIssues(previous, current);
    assert.equal(diff.added.length, 1);
    assert.equal(diff.fixed.length, 1);
    assert.equal(diff.returning.length, 1);
  });

  it("blocks cloud metadata hosts and allows the local demo", () => {
    assert.throws(() => resolveScanUrl("http://169.254.169.254/latest", "http://127.0.0.1:3847"));
    assert.equal(
      resolveScanUrl("/demo/lindenmarkt", "http://127.0.0.1:3847"),
      "http://127.0.0.1:3847/demo/lindenmarkt",
    );
  });

  it("puts the screening disclaimer in the report", () => {
    const scan = {
      id: "scan_test",
      siteId: null,
      url: "http://127.0.0.1:3847/demo/lindenmarkt",
      createdAt: "2026-12-16T10:00:00.000Z",
      status: "complete",
      issues: [],
      pr: null,
    } satisfies Scan;
    const html = reportHtml(scan);
    assert.match(html, new RegExp(DISCLAIMER_EN.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(html, new RegExp(DISCLAIMER_DE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  });
});
