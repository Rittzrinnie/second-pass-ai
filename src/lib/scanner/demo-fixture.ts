import fs from "fs";
import path from "path";
import { sanitizeShopCss } from "@/lib/preview";

export type DemoVariant = "broken" | "fixed";

const DEMO_PATHS: Record<string, DemoVariant> = {
  "/demo/lindenmarkt": "broken",
  "/demo/lindenmarkt-fixed": "fixed",
};

export const DEMO_IMAGE_PATH = "/demo/linden-honey.svg";

function appHosts(appOrigin?: string | null): Set<string> {
  const hosts = new Set<string>(["localhost:3847", "127.0.0.1:3847"]);
  const add = (value: string | null | undefined) => {
    if (!value) return;
    try {
      hosts.add(new URL(value.includes("://") ? value : `https://${value}`).host.toLowerCase());
    } catch {
      // Ignore malformed values.
    }
  };
  add(appOrigin);
  add(process.env.APP_ORIGIN);
  add(process.env.VERCEL_URL);
  add(process.env.VERCEL_BRANCH_URL);
  add(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  return hosts;
}

/**
 * Returns which Lindenmarkt fixture a scan target is, when the URL is the app's own
 * demo page. A demo path on any other host is an ordinary website and returns null.
 */
export function matchDemoFixture(url: string, appOrigin?: string | null): DemoVariant | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const pathname = parsed.pathname.replace(/\/+$/, "") || "/";
  const variant = DEMO_PATHS[pathname];
  if (!variant) return null;
  return appHosts(appOrigin).has(parsed.host.toLowerCase()) ? variant : null;
}

function readFixtureFile(variant: DemoVariant, file: "checkout.html" | "checkout.css"): string {
  const dir = variant === "fixed" ? "lindenmarkt-fixed" : "lindenmarkt";
  return fs.readFileSync(path.join(process.cwd(), "demo-repo", dir, "src", file), "utf8");
}

/** The demo image, read from the app's own public folder. Null when it is not bundled. */
export function demoImage(): Buffer | null {
  try {
    return fs.readFileSync(path.join(process.cwd(), "public", "demo", "linden-honey.svg"));
  } catch {
    return null;
  }
}

/**
 * Builds the full document for a Lindenmarkt fixture from the files in demo-repo, the same
 * markup the app's /demo pages render. Null when the fixture files are not available.
 */
export function demoFixtureDocument(variant: DemoVariant): string | null {
  let html: string;
  let css: string;
  try {
    // Repo-owned markup, kept as-is like the /demo pages: the planted onclick must stay.
    html = readFixtureFile(variant, "checkout.html");
    css = sanitizeShopCss(readFixtureFile(variant, "checkout.css"));
  } catch {
    return null;
  }
  const note =
    variant === "fixed"
      ? "<p>This is the repaired checkout. The broken shop is still at the demo shop address.</p>"
      : "<p>Payment was not taken. The messages in the form are part of the planted issues.</p>";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Lindenmarkt fake shop</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { margin: 0; padding: 1.5rem; background: #ffffff; color: #1a1a1a; font-family: "Segoe UI", system-ui, sans-serif; font-size: 1.0625rem; line-height: 1.5; }
    a { color: #312e81; text-decoration: underline; }
    a:focus-visible, button:focus-visible, input:focus-visible { outline: 3px solid #312e81 !important; outline-offset: 2px !important; }
    .skip-link { position: absolute; left: 0.75rem; top: 0.75rem; transform: translateY(-200%); background: #312e81; color: #ffffff; padding: 0.5rem 1rem; }
    .skip-link:focus { transform: none; }
    .demo-banner { background: #f4d35e; color: #1a1a1a; border: 3px solid #1a1a1a; padding: 0.75rem 1rem; font-weight: 700; margin: 0 0 1rem; }
  </style>
</head>
<body>
  <a class="skip-link" href="#content">Skip to content</a>
  <div id="content">
    <main class="shop">
      <p class="demo-banner" role="note"><strong>Fake shop for this demo.</strong> Not a real store. Do not enter a real email address or card number.</p>
      <h1>Lindenmarkt</h1>
      <p><a href="/">Back to scanner</a></p>
      ${note}
      <style>${css}</style>
      <div>${html}</div>
    </main>
  </div>
</body>
</html>`;
}
