import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RETENTION_DAYS, daysLeft, isExpired, retentionExpiry } from "../src/lib/retention.ts";
import { MAX_SELECTED_PAGES, ScopeError, planScanScope } from "../src/lib/scan-scope.ts";
import { measureTokens, usageTokens, grokJson } from "../src/lib/explain/grok.ts";
import { readFileSync } from "node:fs";

const origin = "https://app.example";

describe("public scan page limit", () => {
  it("scans one page for anonymous requests, whatever pageLimit they send", () => {
    const plan = planScanScope({ url: "https://shop.example/", pageLimit: 50 }, { signedIn: false, origin });
    assert.equal(plan.pageLimit, 1);
    assert.equal(plan.scope, "page");
  });

  it("keeps pageLimit for signed-in requests", () => {
    const plan = planScanScope({ url: "https://shop.example/", pageLimit: 10 }, { signedIn: true, origin });
    assert.equal(plan.pageLimit, 10);
    assert.equal(plan.scope, "site");
  });
});

describe("selected pages scope", () => {
  it("needs a signed-in user", () => {
    assert.throws(
      () => planScanScope({ url: "https://shop.example/", scope: "selected", urls: ["/a"] }, { signedIn: false, origin }),
      ScopeError,
    );
  });

  it("resolves paths against the start URL's site and drops duplicates", () => {
    const plan = planScanScope(
      { url: "https://shop.example/start", scope: "selected", urls: ["/checkout", "https://shop.example/cart", "/checkout", " "] },
      { signedIn: true, origin },
    );
    assert.deepEqual(plan.pages, ["https://shop.example/checkout", "https://shop.example/cart"]);
    assert.equal(plan.scope, "selected");
    assert.equal(plan.url, "https://shop.example/checkout");
  });

  it("refuses pages on another site, too many pages, and private hosts", () => {
    const opts = { signedIn: true, origin };
    assert.throws(() => planScanScope({ url: "https://shop.example/", scope: "selected", urls: ["https://other.example/"] }, opts), /same site/);
    const many = Array.from({ length: MAX_SELECTED_PAGES + 1 }, (_, i) => `/p${i}`);
    assert.throws(() => planScanScope({ url: "https://shop.example/", scope: "selected", urls: many }, opts), /at most/);
    assert.throws(() => planScanScope({ url: "https://169.254.169.254/", scope: "selected", urls: ["/"] }, opts));
    assert.throws(() => planScanScope({ url: "https://shop.example/", scope: "selected", urls: [] }, opts), /at least one/);
  });
});

describe("retention", () => {
  it("expires scans 30 days after they were created", () => {
    const created = new Date("2026-11-01T10:00:00Z");
    const expires = retentionExpiry(created);
    assert.equal(RETENTION_DAYS, 30);
    assert.equal(expires.toISOString(), "2026-12-01T10:00:00.000Z");
    assert.equal(isExpired(expires, new Date("2026-11-30T10:00:00Z")), false);
    assert.equal(isExpired(expires, new Date("2026-12-01T10:00:00Z")), true);
    assert.equal(isExpired(null), false);
    assert.equal(daysLeft(expires, new Date("2026-11-28T10:00:00Z")), 3);
    assert.equal(daysLeft(expires, new Date("2027-01-01T00:00:00Z")), 0);
  });

  it("ships an additive, re-runnable migration for the new scan columns", () => {
    const sql = readFileSync("drizzle/0002_scan_retention_usage_scope.sql", "utf8");
    for (const column of ["expires_at", "tokens_used", "report_downloads", "scope"]) {
      assert.match(sql, new RegExp(`ADD COLUMN IF NOT EXISTS ${column}`));
    }
    assert.doesNotMatch(sql, /^\s*(DROP|TRUNCATE|DELETE)\b/im);
  });
});

describe("token usage", () => {
  it("reads total tokens from the API usage block", () => {
    assert.equal(usageTokens({ usage: { total_tokens: 812 } }), 812);
    assert.equal(usageTokens({ usage: { prompt_tokens: 500, completion_tokens: 120 } }), 620);
    assert.equal(usageTokens({}), 0);
  });

  it("sums the tokens of every xAI call made inside measureTokens", async () => {
    const previous = process.env.XAI_API_KEY;
    process.env.XAI_API_KEY = "test-key";
    const fakeFetch = (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }], usage: { total_tokens: 100 } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;
    try {
      const { tokens } = await measureTokens(async () => {
        await grokJson("s", "u", fakeFetch);
        await grokJson("s", "u", fakeFetch);
      });
      assert.equal(tokens, 200);
      const outside = await measureTokens(async () => "no calls");
      assert.equal(outside.tokens, 0);
    } finally {
      if (previous === undefined) delete process.env.XAI_API_KEY;
      else process.env.XAI_API_KEY = previous;
    }
  });
});
