import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, it } from "node:test";
import { matchDemoFixture } from "../src/lib/scanner/demo-fixture.ts";
import { scanUrl } from "../src/lib/scanner/scan.ts";
import { ScanRedirectError, redirectProblem } from "../src/lib/url-safety.ts";

const APP = "https://second-pass-test.vercel.app";

describe("demo fixture matching", () => {
  it("recognises the app's own demo pages only", () => {
    assert.equal(matchDemoFixture(`${APP}/demo/lindenmarkt`, APP), "broken");
    assert.equal(matchDemoFixture(`${APP}/demo/lindenmarkt/?x=1`, APP), "broken");
    assert.equal(matchDemoFixture(`${APP}/demo/lindenmarkt-fixed`, APP), "fixed");
    assert.equal(matchDemoFixture("http://localhost:3847/demo/lindenmarkt", null), "broken");
  });

  it("treats the same path on another host as an ordinary website", () => {
    assert.equal(matchDemoFixture("https://example.com/demo/lindenmarkt", APP), null);
    assert.equal(matchDemoFixture(`${APP}/other`, APP), null);
    assert.equal(matchDemoFixture("not a url", APP), null);
  });
});

describe("redirect guard", () => {
  it("flags a redirect to another host such as the Vercel login", () => {
    const message = redirectProblem(
      `${APP}/demo/lindenmarkt`,
      "https://vercel.com/sso-api?url=https%3A%2F%2Fx&nonce=secret",
    );
    assert.ok(message);
    assert.match(message, /redirected to https:\/\/vercel\.com\/sso-api/);
    assert.match(message, /Nothing was saved/);
    assert.equal(message.includes("nonce"), false);
  });

  it("flags a redirect to a login path on the same host", () => {
    assert.match(redirectProblem("https://shop.test/account", "https://shop.test/login?next=/account") ?? "", /login page/);
  });

  it("allows ordinary same-site navigation", () => {
    assert.equal(redirectProblem("https://example.com", "https://example.com/"), null);
    assert.equal(redirectProblem("https://example.com/a", "https://www.example.com/a"), null);
    assert.equal(redirectProblem("http://example.com/a", "https://example.com/a/"), null);
    assert.equal(redirectProblem("https://shop.test/login", "https://shop.test/login"), null);
  });
});

describe("scanUrl with the built-in fixture", () => {
  it("scans the broken shop in process, with no network, and finds the planted issues", { timeout: 90_000 }, async () => {
    const { findings, screenshots } = await scanUrl(`${APP}/demo/lindenmarkt`, { appOrigin: APP });
    const rules = new Set(findings.map((finding) => finding.ruleId));
    for (const rule of [
      "meaningful-empty-alt",
      "clickable-no-keyboard",
      "focus-outline-removed",
      "error-not-associated",
      "color-contrast",
    ]) {
      assert.ok(rules.has(rule), `missing ${rule}; found ${[...rules].join(", ")}`);
    }
    assert.ok(rules.has("placeholder-only-label") || rules.has("label"), "missing label finding");
    assert.equal(screenshots.length, findings.length);
    assert.ok(screenshots.some((shot) => shot?.startsWith("data:image/png")));
  });

  it("finds none of the planted issues on the repaired shop", { timeout: 90_000 }, async () => {
    const { findings } = await scanUrl(`${APP}/demo/lindenmarkt-fixed`, { appOrigin: APP });
    const planted = new Set([
      "meaningful-empty-alt",
      "clickable-no-keyboard",
      "focus-outline-removed",
      "error-not-associated",
      "placeholder-only-label",
      "label",
    ]);
    assert.deepEqual(findings.filter((finding) => planted.has(finding.ruleId)).map((finding) => finding.ruleId), []);
  });
});

describe("scanUrl redirect guard", () => {
  it("refuses to save findings when the page lands on a login page", { timeout: 60_000 }, async () => {
    const server: Server = createServer((req, res) => {
      if (req.url?.startsWith("/login")) {
        res.setHeader("content-type", "text/html");
        res.end('<!DOCTYPE html><html lang="en"><head><title>Sign in</title></head><body><main><h1>Sign in</h1></main></body></html>');
        return;
      }
      res.statusCode = 302;
      res.setHeader("location", "/login?next=/private");
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    try {
      await assert.rejects(
        scanUrl(`http://127.0.0.1:${port}/private`, { allowPrivateNetwork: true }),
        (error: unknown) => error instanceof ScanRedirectError && /login page/.test(error.message),
      );
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
