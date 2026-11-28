import AxeBuilder from "@axe-core/playwright";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { runCustomChecks } from "@/lib/scanner/custom-checks";
import type { RawFinding, Severity } from "@/lib/types";
import { wcagFromTags } from "@/lib/wcag";
import { ScanRedirectError, redirectProblem } from "@/lib/url-safety";
import { assertPublicUrl, publicUrlChecker } from "@/lib/net-guard";
import { DEMO_IMAGE_PATH, demoFixtureDocument, demoImage, matchDemoFixture } from "@/lib/scanner/demo-fixture";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function launchBrowser(): Promise<Browser> {
  if (process.env.VERCEL) {
    const [{ default: chromiumPack }, { chromium }] = await Promise.all([
      import("@sparticuz/chromium"),
      import("playwright-core"),
    ]);
    chromiumPack.setGraphicsMode = false;
    return chromium.launch({
      args: chromiumPack.args,
      executablePath: await chromiumPack.executablePath(),
      headless: true,
    });
  }
  const { chromium } = await import("playwright");
  const executablePath = process.env.CHROMIUM_PATH;
  return chromium.launch({
    headless: true,
    executablePath: executablePath || undefined,
    args: executablePath ? ["--no-sandbox", "--disable-dev-shm-usage"] : [],
  });
}

export type ScanOptions = {
  dismissCookieBanner?: boolean;
  authCookie?: string | null;
  authHeader?: string | null;
  /** Origin of this app for the current request. Used to recognise the built-in demo shop. */
  appOrigin?: string | null;
  /** Tests only. Never set from request input. Skips the private-network checks. */
  allowPrivateNetwork?: boolean;
};

const MAX_REDIRECTS = 5;

/**
 * Routes every request of a browser context through an allow check. Playwright does not route
 * the hops of a redirect the browser follows itself, so redirects are never handed to the
 * browser: sub-resource redirects are followed here, hop by hop, and a redirect of the main
 * document is recorded and returned by takeRedirect() so the caller navigates to it again,
 * which sends the new request back through this check.
 */
export async function installNetworkGuard(context: BrowserContext, isAllowed: (url: string) => Promise<boolean>) {
  let pendingRedirect: string | null = null;
  await context.route("**/*", async (route) => {
    const request = route.request();
    let target = request.url();
    if (!/^https?:/i.test(target) || !(await isAllowed(target))) {
      await route.abort("blockedbyclient");
      return;
    }
    const mainDocument =
      request.isNavigationRequest() && request.frame().parentFrame() === null;
    try {
      for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        const response = await route.fetch({ url: target, maxRedirects: 0 });
        const location = response.headers()["location"];
        if (response.status() < 300 || response.status() >= 400 || !location) {
          await route.fulfill({ response });
          return;
        }
        const next = new URL(location, target).toString();
        if (!/^https?:/i.test(next) || !(await isAllowed(next))) {
          await route.abort("blockedbyclient");
          return;
        }
        if (mainDocument) {
          pendingRedirect = next;
          await route.fulfill({ status: 200, contentType: "text/html", body: "" });
          return;
        }
        target = next;
      }
      await route.abort("failed");
    } catch {
      await route.abort("failed").catch(() => undefined);
    }
  });
  await context.routeWebSocket(/.*/, (socket) => socket.close());
  return {
    takeRedirect(): string | null {
      const next = pendingRedirect;
      pendingRedirect = null;
      return next;
    },
  };
}

async function dismissCookieBanner(page: Page) {
  const names = [/accept all/i, /accept/i, /agree/i, /allow all/i, /akzeptieren/i, /alle akzeptieren/i, /zustimmen/i];
  for (const name of names) {
    const button = page.getByRole("button", { name }).first();
    if ((await button.count().catch(() => 0)) === 0) continue;
    await button.click({ timeout: 1500 }).catch(() => undefined);
    return;
  }
}

function asSeverity(impact: string | null | undefined): Severity {
  if (impact === "critical" || impact === "serious" || impact === "moderate" || impact === "minor") {
    return impact;
  }
  return "serious";
}

export async function collectFindings(page: Page): Promise<RawFinding[]> {
  const axe = await new AxeBuilder({ page })
    .withTags(AXE_TAGS)
    .exclude("nextjs-portal")
    .exclude("[data-nextjs-dev-overlay]")
    .analyze();

  const findings: RawFinding[] = [];
  for (const violation of axe.violations) {
    for (const node of violation.nodes) {
      const rawTarget = node.target[node.target.length - 1];
      const selector = typeof rawTarget === "string" ? rawTarget : "";
      findings.push({
        ruleId: violation.id,
        source: "axe",
        wcag: wcagFromTags(violation.tags),
        severity: asSeverity(violation.impact),
        help: violation.help,
        description: violation.description,
        selector,
        html: node.html.slice(0, 500),
      });
    }
  }

  const custom = await runCustomChecks(page);
  findings.push(...custom);

  const seen = new Set<string>();
  return findings.filter((finding) => {
    const key = `${finding.ruleId}@@${finding.selector}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function screenshotOf(page: Page, selector: string): Promise<string | null> {
  if (!selector) return null;
  try {
    const locator = page.locator(selector).first();
    if ((await locator.count()) === 0) return null;
    const buffer = await locator.screenshot({ timeout: 4000 });
    return `data:image/png;base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function scanUrl(
  url: string,
  options: ScanOptions = {},
): Promise<{ findings: RawFinding[]; screenshots: (string | null)[] }> {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  try {
    if (options.authCookie) {
      const [name, ...rest] = options.authCookie.split("=");
      if (name && rest.length) {
        await context.addCookies([{ name: name.trim(), value: rest.join("=").trim(), url }]);
      }
    }
    const page = await context.newPage();
    if (options.authHeader) {
      const [name, ...rest] = options.authHeader.split(":");
      if (name && rest.length) {
        await page.setExtraHTTPHeaders({ [name.trim()]: rest.join(":").trim() });
      }
    }
    const fixtureVariant = matchDemoFixture(url, options.appOrigin);
    const fixtureDocument = fixtureVariant ? demoFixtureDocument(fixtureVariant) : null;
    if (fixtureDocument) {
      // The app's own Lindenmarkt demo is served from the repo files, in process. The browser
      // never makes a network request, so it works behind Deployment Protection.
      const target = new URL(url);
      const image = demoImage();
      await context.route("**/*", async (route) => {
        const requested = new URL(route.request().url());
        if (requested.host === target.host && requested.pathname.replace(/\/+$/, "") === target.pathname.replace(/\/+$/, "")) {
          await route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: fixtureDocument });
        } else if (requested.host === target.host && requested.pathname === DEMO_IMAGE_PATH && image) {
          await route.fulfill({ status: 200, contentType: "image/svg+xml", body: image });
        } else {
          await route.abort();
        }
      });
    }
    let guard: Awaited<ReturnType<typeof installNetworkGuard>> | null = null;
    if (!fixtureDocument && !options.allowPrivateNetwork) {
      // SSRF: the target and every request the page makes must resolve to public addresses.
      await assertPublicUrl(url);
      guard = await installNetworkGuard(context, publicUrlChecker());
    }
    let current = url;
    for (let hop = 0; ; hop += 1) {
      await page.goto(current, { waitUntil: "domcontentloaded", timeout: 45000 });
      const next = guard?.takeRedirect() ?? null;
      if (!next) break;
      if (hop >= MAX_REDIRECTS) throw new ScanRedirectError("The page redirected too many times. Nothing was saved.");
      current = next;
    }
    await page.locator("main").first().waitFor({ timeout: 15000 }).catch(() => undefined);
    const redirected = redirectProblem(url, page.url());
    if (redirected) throw new ScanRedirectError(redirected);
    if (options.dismissCookieBanner) await dismissCookieBanner(page);
    const findings = await collectFindings(page);
    const screenshots: (string | null)[] = [];
    for (const finding of findings) {
      screenshots.push(await screenshotOf(page, finding.selector));
    }
    return { findings, screenshots };
  } finally {
    await context.close();
    await browser.close();
  }
}
