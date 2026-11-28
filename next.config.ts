import type { NextConfig } from "next";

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
    "/api/scan": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/cron/scan": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/sites/*/scan": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/sites/*/deploy": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/scans/*/pdf": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/v1/code-check": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/webhooks/github": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/webhooks/vercel": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
};

export default nextConfig;
