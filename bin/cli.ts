import fs from "fs";
import { analyzeCode } from "../src/lib/code-check/analyze";

const [command, file, ...rest] = process.argv.slice(2);

function help() {
  console.log(`secondpass check <file> [--api <url> --token <token>]
Checks JSX, HTML, or CSS for accessibility issues.
Use --api to call a Second Pass server (POST /api/v1/code-check).
Without --api, the check runs locally with static analysis and eslint-plugin-jsx-a11y.`);
}

async function main() {
  if (command !== "check" || !file) {
    help();
    process.exit(command === "check" ? 1 : 0);
  }
  const code = fs.readFileSync(file, "utf8");
  const api = rest.includes("--api") ? rest[rest.indexOf("--api") + 1] : process.env.SECOND_PASS_URL;
  const token = rest.includes("--token") ? rest[rest.indexOf("--token") + 1] : process.env.SECOND_PASS_TOKEN;
  if (api) {
    const response = await fetch(new URL("/api/v1/code-check", api), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ code, filename: file, axe: rest.includes("--axe") }),
    });
    const body = (await response.json()) as { findings?: { severity: string; line: number; message: string; ruleId: string }[]; error?: string };
    if (!response.ok) {
      console.error(body.error || "Code check failed.");
      process.exit(1);
    }
    print(body.findings || []);
    process.exit((body.findings || []).length ? 1 : 0);
  }
  const findings = analyzeCode(code, file);
  print(findings);
  process.exit(findings.length ? 1 : 0);
}

function print(findings: { severity: string; line: number; message: string; ruleId: string }[]) {
  if (!findings.length) {
    console.log("No accessibility issues found by this check.");
    return;
  }
  for (const finding of findings) {
    console.log(`${finding.severity} ${finding.ruleId} line ${finding.line}: ${finding.message}`);
  }
  console.log("This is an automated screening, not a legal assessment or a BFSG conformity certificate.");
}

main();
