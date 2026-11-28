import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import {
  cookieFrom,
  decideScanAccess,
  roleAllows,
  scanAccessToken,
  scanCookieName,
  validScanToken,
} from "../src/lib/access.ts";
import {
  BlockedUrlError,
  assertPublicUrl,
  assertSafeUrlShape,
  createSafeFetch,
  isPrivateAddress,
} from "../src/lib/net-guard.ts";
import { installNetworkGuard, launchBrowser, scanUrl } from "../src/lib/scanner/scan.ts";
import { resolveScanUrl } from "../src/lib/url-safety.ts";
import { discoverUrls } from "../src/lib/crawl.ts";

describe("scan access", () => {
  const token = scanAccessToken("scan_abc");

  it("lets only the token holder open an anonymous scan", () => {
    const anon = { workspaceId: null, userId: null };
    assert.equal(decideScanAccess(anon, "scan_abc", { userId: null, token, isMember: false }), true);
    assert.equal(decideScanAccess(anon, "scan_abc", { userId: null, token: null, isMember: false }), false);
    assert.equal(decideScanAccess(anon, "scan_abc", { userId: "u2", token: null, isMember: false }), false);
    assert.equal(decideScanAccess(anon, "scan_other", { userId: null, token, isMember: false }), false);
    assert.equal(validScanToken("scan_abc", `${token.slice(0, -1)}x`), false);
  });

  it("limits workspace scans to signed-in members, whatever token is sent", () => {
    const owned = { workspaceId: "ws_1", userId: "u1" };
    assert.equal(decideScanAccess(owned, "scan_abc", { userId: "u1", token: null, isMember: true }), true);
    assert.equal(decideScanAccess(owned, "scan_abc", { userId: "u2", token: null, isMember: false }), false);
    assert.equal(decideScanAccess(owned, "scan_abc", { userId: null, token, isMember: false }), false);
  });

  it("limits a personal scan without a workspace to its user", () => {
    const personal = { workspaceId: null, userId: "u1" };
    assert.equal(decideScanAccess(personal, "scan_abc", { userId: "u1", token: null, isMember: false }), true);
    assert.equal(decideScanAccess(personal, "scan_abc", { userId: null, token, isMember: false }), false);
  });

  it("treats a missing scan like a denied one", () => {
    assert.equal(decideScanAccess(null, "scan_abc", { userId: "u1", token, isMember: true }), false);
  });

  it("reads the access cookie", () => {
    const header = `a=1; ${scanCookieName("scan_abc")}=${token}; b=2`;
    assert.equal(cookieFrom(header, scanCookieName("scan_abc")), token);
    assert.equal(cookieFrom(header, "missing"), null);
  });
});

describe("workspace roles", () => {
  it("lets members read and edit, and only owners delete and manage", () => {
    assert.equal(roleAllows("member", "read"), true);
    assert.equal(roleAllows("member", "edit"), true);
    assert.equal(roleAllows("member", "delete"), false);
    assert.equal(roleAllows("member", "manage"), false);
    assert.equal(roleAllows("owner", "delete"), true);
    assert.equal(roleAllows("owner", "manage"), true);
    assert.equal(roleAllows(null, "read"), false);
    assert.equal(roleAllows("viewer", "read"), false);
  });
});

describe("SSRF address checks", () => {
  it("blocks private, loopback, link-local, CGNAT, metadata and IPv6 local ranges", () => {
    for (const ip of [
      "127.0.0.1",
      "10.0.0.1",
      "172.16.5.4",
      "192.168.1.1",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:127.0.0.1",
      "::ffff:a9fe:a9fe",
      "64:ff9b::10.0.0.1",
    ]) {
      assert.equal(isPrivateAddress(ip), true, ip);
    }
    for (const ip of ["93.184.215.14", "1.1.1.1", "2606:4700:4700::1111"]) {
      assert.equal(isPrivateAddress(ip), false, ip);
    }
  });

  it("rejects bad schemes, credentials, ports and internal names before DNS", () => {
    for (const url of [
      "file:///etc/passwd",
      "ftp://example.com/",
      "http://user:pass@example.com/",
      "http://example.com:8080/",
      "http://169.254.169.254/latest/meta-data/",
      "http://127.0.0.1/",
      "http://[::1]/",
      "http://localhost/",
      "http://metadata.google.internal/",
      "http://intranet/",
    ]) {
      assert.throws(() => assertSafeUrlShape(url), BlockedUrlError, url);
    }
    assert.equal(assertSafeUrlShape("https://example.com/").hostname, "example.com");
  });

  it("rejects a public-looking host name that resolves to a private address", async () => {
    const lookup = async (host: string) => (host === "evil.test" ? ["93.184.215.14", "10.0.0.7"] : ["93.184.215.14"]);
    await assert.rejects(assertPublicUrl("https://evil.test/", lookup), BlockedUrlError);
    await assertPublicUrl("https://fine.test/", lookup);
  });

  it("rejects private literals typed into the scan form, but still allows this app's own paths", () => {
    assert.throws(() => resolveScanUrl("http://10.0.0.1/", "https://app.test"));
    assert.throws(() => resolveScanUrl("http://[fd00::1]/", "https://app.test"));
    assert.equal(resolveScanUrl("/demo/lindenmarkt", "http://127.0.0.1:3847"), "http://127.0.0.1:3847/demo/lindenmarkt");
  });

  it("checks every redirect hop in crawl and ownership fetches", async () => {
    const calls: string[] = [];
    const fake = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.startsWith("https://public.test/")) {
        return new Response(null, { status: 302, headers: { location: "http://internal.test/admin" } });
      }
      return new Response("secret");
    }) as typeof fetch;
    const lookup = async (host: string) => (host === "internal.test" ? ["192.168.0.10"] : ["93.184.215.14"]);
    const guarded = createSafeFetch(lookup, fake);
    await assert.rejects(guarded("https://public.test/start"), BlockedUrlError);
    assert.deepEqual(calls, ["https://public.test/start"]);
    const pages = await discoverUrls("https://public.test/start", 5, guarded);
    assert.deepEqual(pages, ["https://public.test/start"]);
  });
});

describe("browser network guard", () => {
  let allowed: Server;
  let forbidden: Server;
  let forbiddenHits = 0;
  let allowedOrigin = "";
  let forbiddenOrigin = "";

  before(async () => {
    forbidden = createServer((_req, res) => {
      forbiddenHits += 1;
      res.end("internal");
    });
    await new Promise<void>((resolve) => forbidden.listen(0, "127.0.0.1", resolve));
    forbiddenOrigin = `http://127.0.0.1:${(forbidden.address() as AddressInfo).port}`;
    allowed = createServer((req, res) => {
      if (req.url === "/hop") {
        res.statusCode = 301;
        res.setHeader("location", "/");
        res.end();
        return;
      }
      if (req.url === "/redirect") {
        res.statusCode = 302;
        res.setHeader("location", `${forbiddenOrigin}/secret`);
        res.end();
        return;
      }
      res.setHeader("content-type", "text/html");
      res.end(
        `<!DOCTYPE html><html lang="en"><head><title>t</title></head><body><main><h1>Hi</h1>` +
          `<img alt="x" src="${forbiddenOrigin}/pixel.png"><script>fetch("${forbiddenOrigin}/xhr").catch(()=>{})</script>` +
          `</main></body></html>`,
      );
    });
    await new Promise<void>((resolve) => allowed.listen(0, "127.0.0.1", resolve));
    allowedOrigin = `http://127.0.0.1:${(allowed.address() as AddressInfo).port}`;
  });

  after(async () => {
    await new Promise((resolve) => allowed.close(resolve));
    await new Promise((resolve) => forbidden.close(resolve));
  });

  it("blocks sub-requests and redirects to forbidden hosts", { timeout: 60_000 }, async () => {
    const browser = await launchBrowser();
    const context = await browser.newContext({ serviceWorkers: "block" });
    try {
      const guard = await installNetworkGuard(context, async (url) => url.startsWith(allowedOrigin));
      const page = await context.newPage();
      await page.goto(`${allowedOrigin}/`, { waitUntil: "load" });
      await page.waitForTimeout(300);
      assert.equal(await page.locator("h1").textContent(), "Hi");
      await page.goto(`${allowedOrigin}/redirect`).catch(() => undefined);
      assert.equal(guard.takeRedirect(), null);
      assert.equal(forbiddenHits, 0);
      const fresh = await context.newPage();
      await fresh.goto(`${allowedOrigin}/hop`);
      assert.equal(guard.takeRedirect(), `${allowedOrigin}/`, "an allowed redirect is handed back to be followed");
    } finally {
      await context.close();
      await browser.close();
    }
  });

  it("refuses to scan private targets unless the test-only switch is set", { timeout: 30_000 }, async () => {
    for (const url of ["http://127.0.0.1/", "http://10.0.0.1/", "http://169.254.169.254/latest/meta-data/"]) {
      await assert.rejects(scanUrl(url), BlockedUrlError, url);
    }
  });
});
