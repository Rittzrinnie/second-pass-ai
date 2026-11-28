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
  ],
  outputFileTracingIncludes: {
    "/api/**": ["./src/lib/scanner/custom-checks.browser.js"],
  },
};

export default nextConfig;
