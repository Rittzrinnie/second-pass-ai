import fs from "fs";
import path from "path";
import type { Page } from "playwright";
import type { RawFinding } from "@/lib/types";

const source = fs.readFileSync(
  path.join(process.cwd(), "src/lib/scanner/custom-checks.browser.js"),
  "utf8",
);

const evaluateScript = new Function(
  "script",
  "const run = new Function(script + '; return collectCustomFindings();'); return run();",
) as (script: string) => RawFinding[];

export async function runCustomChecks(page: Page): Promise<RawFinding[]> {
  return page.evaluate(evaluateScript, source);
}
