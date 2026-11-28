import type { NextConfig } from "next";

const CHROMIUM_FILES = ["./node_modules/@sparticuz/chromium/bin/**"];
// Routes that run scans also serve the built-in Lindenmarkt demo from these files.
const BROWSER_FILES = [...CHROMIUM_FILES, "./demo-repo/**", "./public/demo/**"];

const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: [
    "playwright",
    "playwright-core",
    "@axe-core/playwright",
    "axe-core",
    "eslint",
    "@babel/eslint-parser",
    "eslint-plugin-jsx-a11y",
    "postgres",
    "@sparticuz/chromium",
  ],
  outputFileTracingIncludes: {
    "/api/**": ["./src/lib/scanner/custom-checks.browser.js"],
    // @sparticuz/chromium loads its compressed binaries from bin/ by path, so file
    // tracing cannot see them. Include them for every route that launches a browser.
    "/api/scan": BROWSER_FILES,
    "/api/cron/scan": BROWSER_FILES,
    "/api/sites/*/scan": BROWSER_FILES,
    "/api/sites/*/deploy": BROWSER_FILES,
    "/api/scans/*/pdf": CHROMIUM_FILES,
    "/api/v1/code-check": CHROMIUM_FILES,
    "/api/webhooks/github": BROWSER_FILES,
    "/api/webhooks/vercel": BROWSER_FILES,
  },
};

export default nextConfig;
