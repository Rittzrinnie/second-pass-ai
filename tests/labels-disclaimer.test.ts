import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { AVOID_PHRASES, DISCLAIMER_DE, DISCLAIMER_EN } from "../src/lib/disclaimer.ts";
import { fixLabel, labelIssue, labelPullRequest, prLabel } from "../src/lib/labels.ts";
import { reportHtml } from "../src/lib/report/render.ts";
import type { Issue, PullRequestRecord, Scan } from "../src/lib/types.ts";

const version = {
  id: "proposed",
  source: "proposed" as const,
  origin: "fixture" as const,
  createdAt: "2026-11-28T09:00:00.000Z",
  notes: null,
  summary: "Add a label",
  before: "<input>",
  after: '<label for="e">Email</label><input id="e">',
  diff: "-<input>\n+<label>",
  language: "html" as const,
  patchId: "email-label",
};

const issue: Issue = {
  id: "i1",
  ruleId: "placeholder-only-label",
  source: "custom",
  wcag: ["1.3.1"],
  severity: "critical",
  help: "Field has no label",
  description: "d",
  selector: "input[name=email]",
  html: "<input>",
  screenshot: null,
  explanation: {
    en: { what: "Missing label", who: "Screen reader users", why: "Needed" },
    de: { what: "Beschriftung fehlt", who: "Screenreader", why: "Nötig" },
    origin: "fixture",
  },
  versions: [version],
  approvedVersionId: "proposed",
  patchId: "email-label",
};

const pr: PullRequestRecord = {
  createdAt: "2026-11-28T09:00:00.000Z",
  mode: "simulated",
  title: "Accessibility fixes from Second Pass",
  body: "b",
  diff: "",
  url: null,
  branch: "a11y/fixes-x",
  base: "main",
  files: [],
  approvedIssueIds: ["i1"],
  note: "n",
  previewHtml: null,
  previewCss: null,
};

const scan: Scan = {
  id: "scan_x",
  siteId: null,
  url: "https://example.com/",
  createdAt: "2026-11-28T09:00:00.000Z",
  status: "complete",
  issues: [issue],
  pr,
};

describe("fix and pull request labels", () => {
  it("labels saved-pattern fixes as template suggestions and AI drafts as drafts", () => {
    assert.equal(fixLabel(version).label, "Template suggestion");
    assert.equal(fixLabel({ origin: "grok" }).label, "AI draft suggestion");
    assert.match(fixLabel(version, { needsReview: true }).detail, /human review/);
  });

  it("labels simulated pull requests as Simulated and never as a real fix", () => {
    assert.equal(prLabel(pr).label, "Simulated");
    assert.match(prLabel(pr).detail, /Nothing was pushed/);
    assert.equal(prLabel({ mode: "github" }).kind, "github");
    assert.match(prLabel({ mode: "github" }).detail, /Review and test/);
  });

  it("adds the labels to API payloads", () => {
    assert.equal(labelIssue(issue).versions[0].fixLabel.label, "Template suggestion");
    assert.equal(labelPullRequest(pr).label.label, "Simulated");
  });
});

describe("report and PDF content", () => {
  const html = reportHtml(scan);

  it("includes the full product disclaimer in English and German", () => {
    assert.ok(html.includes(DISCLAIMER_EN.replace(/&/g, "&amp;")));
    assert.ok(html.includes(DISCLAIMER_DE.replace(/&/g, "&amp;")));
    assert.match(html, /<p lang="de">/);
  });

  it("labels every suggested fix and the simulated pull request", () => {
    assert.match(html, /<th>Suggested fix<\/th>/);
    assert.match(html, /Template suggestion \(approved\)/);
    assert.match(html, /Pull request: Simulated/);
  });

  it("uses the reviewed legal wording", () => {
    assert.match(DISCLAIMER_EN, /does not certify conformance and is not legal advice/);
    assert.match(DISCLAIMER_EN, /many criteria require manual review/);
    assert.match(DISCLAIMER_DE, /zertifiziert keine Konformität und ersetzt keine Rechtsberatung/);
    assert.match(DISCLAIMER_DE, /Wirtschaftsakteur/);
  });
});

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

describe("product copy", () => {
  it("shows the disclaimer component on the scan, report and pull request pages", () => {
    for (const page of ["src/app/scans/[id]/page.tsx", "src/app/scans/[id]/report/page.tsx", "src/app/scans/[id]/pr/page.tsx", "src/app/scans/[id]/pr/preview/page.tsx"]) {
      assert.match(readFileSync(page, "utf8"), /<ProductDisclaimer \/>/, page);
    }
  });

  it("labels fixes and the pull request on the report page", () => {
    const report = readFileSync("src/app/scans/[id]/report/page.tsx", "utf8");
    assert.match(report, /Suggested fix/);
    assert.match(report, /fixLabel\(/);
    assert.match(report, /prLabel\(/);
  });

  it("never makes claims from the avoid list", () => {
    // The disclaimer names some phrases only to deny them; the explanation prompt tells the model what not to say.
    const exempt = new Set([join("src", "lib", "disclaimer.ts"), join("src", "lib", "explain", "explain.ts")]);
    const offenders: string[] = [];
    for (const file of [...filesUnder("src"), "README.md"]) {
      if (exempt.has(file) || !/\.(tsx?|js|md)$/.test(file)) continue;
      const text = readFileSync(file, "utf8").toLowerCase();
      for (const phrase of AVOID_PHRASES) if (text.includes(phrase)) offenders.push(`${file}: ${phrase}`);
    }
    assert.deepEqual(offenders, []);
  });
});
