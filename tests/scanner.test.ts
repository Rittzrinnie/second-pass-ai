import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { readFileSync } from "fs";
import type { Browser, BrowserContext, Page } from "playwright";
import { runCustomChecks } from "../src/lib/scanner/custom-checks.ts";
import { collectFindings, launchBrowser } from "../src/lib/scanner/scan.ts";

const brokenHtml = readFileSync("demo-repo/lindenmarkt/src/checkout.html", "utf8");
const brokenCss = readFileSync("demo-repo/lindenmarkt/src/checkout.css", "utf8");
const fixedHtml = readFileSync("demo-repo/lindenmarkt-fixed/src/checkout.html", "utf8");
const fixedCss = readFileSync("demo-repo/lindenmarkt-fixed/src/checkout.css", "utf8");

function documentFor(html: string, css: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Lindenmarkt</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    a { color: #08342c; text-decoration: underline; }
    a:focus-visible { outline: 3px solid #08342c; outline-offset: 2px; }
    ${css}
  </style>
</head>
<body>
  <a href="#content" style="display:inline-block;min-height:44px;min-width:44px;padding:12px">Skip</a>
  <main id="content" class="shop">
    <h1>Lindenmarkt</h1>
    ${html}
  </main>
</body>
</html>`;
}

async function open(context: BrowserContext, html: string): Promise<Page> {
  const page = await context.newPage();
  await page.setContent(html, { waitUntil: "load" });
  return page;
}

describe("scanner", () => {
  let browser: Browser;
  let context: BrowserContext;

  before(async () => {
    browser = await launchBrowser();
    context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  });

  after(async () => {
    await context.close();
    await browser.close();
  });

  it("flags the custom patterns and ignores a decorative icon", { timeout: 60_000 }, async () => {
    const page = await open(
      context,
      `<!DOCTYPE html><html lang="en"><head><title>Checks</title></head><body>
        <img alt="" src="/icon.svg" width="16" height="16" class="icon" />
        <a href="/item"><img alt="" src="/product-photo.png" width="40" height="40" /></a>
        <p class="error" id="email-error">Error: Enter a valid email address.</p>
        <input name="email" aria-invalid="true" />
        <p class="error" id="card-error">Error: Enter the card number.</p>
        <input name="card" aria-invalid="true" aria-describedby="card-error" />
        <style>.box:focus { outline: none; box-shadow: none; }</style>
        <input class="box" name="focus" />
        <div onclick="void(0)">Pay</div>
        <button type="button">Safe</button>
      </body></html>`,
    );
    const findings = await runCustomChecks(page);
    const rules = findings.map((finding) => `${finding.ruleId}:${finding.selector}`);
    assert.ok(findings.some((finding) => finding.ruleId === "meaningful-empty-alt"));
    assert.equal(findings.filter((finding) => finding.html.includes("icon.svg")).length, 0);
    assert.ok(findings.some((finding) => finding.ruleId === "error-not-associated" && finding.selector.includes("email")));
    assert.equal(
      findings.filter((finding) => finding.ruleId === "error-not-associated" && finding.selector.includes("card")).length,
      0,
    );
    assert.ok(findings.some((finding) => finding.ruleId === "focus-outline-removed"));
    assert.ok(findings.some((finding) => finding.ruleId === "clickable-no-keyboard"));
    assert.equal(findings.some((finding) => finding.html.includes(">Safe<")), false);
    await page.close();
    void rules;
  });

  it("finds all five planted Lindenmarkt issues", { timeout: 60_000 }, async () => {
    const page = await open(context, documentFor(brokenHtml, brokenCss));
    const findings = await collectFindings(page);
    const rules = new Set(findings.map((finding) => finding.ruleId));
    const missing = [
      "clickable-no-keyboard",
      "color-contrast",
      "placeholder-only-label",
      "meaningful-empty-alt",
      "error-not-associated",
      "focus-outline-removed",
    ].filter((rule) => !rules.has(rule));
    assert.deepEqual(missing, [], `missing ${missing.join(", ")}; saw ${[...rules].join(", ")}`);
    assert.ok(findings.filter((finding) => finding.ruleId === "placeholder-only-label").length >= 2);
    assert.ok(findings.filter((finding) => finding.ruleId === "error-not-associated").length >= 2);
    await page.close();
  });

  it("does not report the planted issues on the repaired shop", { timeout: 60_000 }, async () => {
    const page = await open(context, documentFor(fixedHtml, fixedCss));
    const findings = await collectFindings(page);
    const planted = findings.filter((finding) =>
      [
        "clickable-no-keyboard",
        "color-contrast",
        "placeholder-only-label",
        "meaningful-empty-alt",
        "error-not-associated",
        "focus-outline-removed",
      ].includes(finding.ruleId),
    );
    assert.deepEqual(
      planted.map((finding) => `${finding.ruleId} ${finding.selector}`),
      [],
    );
    await page.close();
  });
});
