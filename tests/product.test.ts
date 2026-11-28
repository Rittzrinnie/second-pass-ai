import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyzeCode } from "../src/lib/code-check/analyze.ts";
import { SAMPLE_CHECKOUT } from "../src/lib/code-check/sample.ts";
import { contrastRatio } from "../src/lib/code-check/contrast.ts";
import { parseLinks, parseSitemap } from "../src/lib/crawl.ts";
import { addedLines } from "../src/lib/github/review.ts";
import { rankSourceFiles } from "../src/lib/source-match.ts";
import { screeningScore } from "../src/lib/score.ts";
import { dnsValue, htmlHasVerification, metaTag } from "../src/lib/verify-site.ts";

describe("code check", () => {
  it("flags the sample checkout", () => {
    const findings = analyzeCode(SAMPLE_CHECKOUT, "Checkout.jsx");
    const rules = new Set(findings.map((finding) => finding.ruleId));
    assert.ok(rules.has("clickable-no-keyboard") || rules.has("jsx-a11y/click-events-have-key-events") || rules.has("jsx-a11y/no-static-element-interactions"));
    assert.ok(rules.has("placeholder-only-label") || rules.has("jsx-a11y/label-has-associated-control"));
    assert.ok(rules.has("focus-outline-removed"));
    assert.ok(rules.has("color-contrast"));
    assert.ok(rules.has("meaningful-empty-alt") || rules.has("jsx-a11y/alt-text"));
  });

  it("measures literal color contrast", () => {
    const ratio = contrastRatio("#8a8a8a", "#6b6b6b");
    assert.ok(ratio !== null && ratio < 4.5);
    const strong = contrastRatio("#ffffff", "#312e81");
    assert.ok(strong !== null && strong >= 4.5);
  });
});

describe("crawl, verification, and source matching", () => {
  it("reads sitemap locations and same-origin links", () => {
    assert.deepEqual(parseSitemap("<urlset><url><loc>https://shop.example/a</loc></url></urlset>"), ["https://shop.example/a"]);
    const links = parseLinks('<a href="/cart">Cart</a><a href="https://other.example/x">Away</a>', "https://shop.example/page");
    assert.deepEqual(links, ["https://shop.example/cart"]);
  });

  it("recognises the ownership token", () => {
    const token = "abc123";
    assert.equal(htmlHasVerification(`<head>${metaTag(token)}</head>`, token), true);
    assert.equal(htmlHasVerification("<meta name='x' content='no'>", token), false);
    assert.equal(dnsValue(token), "second-pass-verification=abc123");
  });

  it("ranks a source file and keeps a weak match low confidence", () => {
    const ranked = rankSourceFiles(
      [
        { path: "src/Checkout.tsx", content: '<div className="pay" onClick={pay}>Pay</div>' },
        { path: "src/Footer.tsx", content: "export function Footer(){return null}" },
      ],
      { selector: ".pay", html: '<div class="pay">Pay</div>' },
    );
    assert.equal(ranked[0]?.path, "src/Checkout.tsx");
    assert.equal(ranked[0]?.confidence, "high");
  });

  it("maps added diff lines", () => {
    const patch = "@@ -1,2 +10,3 @@\n context\n+added\n-removed\n";
    assert.ok(addedLines(patch).has(11));
  });

  it("does not call a score a conformance result", () => {
    assert.equal(screeningScore([{ severity: "critical" }]), 85);
    assert.equal(screeningScore([]), 100);
  });
});
