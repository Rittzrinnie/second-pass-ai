import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "playwright-core";
import { runCustomChecks } from "@/lib/scanner/custom-checks";
import type { RawFinding, Severity } from "@/lib/types";
import { wcagFromTags } from "@/lib/wcag";
import { ScanRedirectError, redirectProblem } from "@/lib/url-safety";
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
};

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
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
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
      await page.route("**/*", async (route) => {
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
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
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
