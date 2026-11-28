import { Linter } from "eslint";
import jsxA11y from "eslint-plugin-jsx-a11y";
import babelParser from "@babel/eslint-parser";
import { contrastRatio } from "./contrast";

export type CodeFinding = {
  ruleId: string;
  severity: "critical" | "serious" | "moderate" | "minor";
  wcag: string[];
  message: string;
  line: number;
  column: number;
  snippet: string;
  source: "eslint" | "static" | "axe";
};

const WCAG: Record<string, { severity: CodeFinding["severity"]; wcag: string[]; message: string }> = {
  "jsx-a11y/alt-text": {
    severity: "serious",
    wcag: ["1.1.1"],
    message: "Image is missing a text alternative.",
  },
  "jsx-a11y/click-events-have-key-events": {
    severity: "critical",
    wcag: ["2.1.1"],
    message: "A click handler has no keyboard equivalent.",
  },
  "jsx-a11y/no-static-element-interactions": {
    severity: "critical",
    wcag: ["2.1.1", "4.1.2"],
    message: "A non-interactive element is used as a control.",
  },
  "jsx-a11y/no-noninteractive-element-interactions": {
    severity: "serious",
    wcag: ["4.1.2"],
    message: "A non-interactive element has an interaction handler.",
  },
  "jsx-a11y/label-has-associated-control": {
    severity: "critical",
    wcag: ["1.3.1", "4.1.2"],
    message: "A form control is missing a label.",
  },
  "jsx-a11y/anchor-is-valid": {
    severity: "serious",
    wcag: ["2.4.4"],
    message: "A link has no valid href.",
  },
  "jsx-a11y/interactive-supports-focus": {
    severity: "critical",
    wcag: ["2.1.1"],
    message: "An interactive element cannot be focused.",
  },
};

const linter = new Linter({ configType: "flat" });

function lineAt(code: string, index: number): { line: number; column: number; snippet: string } {
  const upto = code.slice(0, index);
  const line = upto.split("\n").length;
  const column = upto.length - upto.lastIndexOf("\n");
  const snippet = code.split("\n")[line - 1] ?? "";
  return { line, column, snippet: snippet.trim().slice(0, 240) };
}

function pushUnique(findings: CodeFinding[], finding: CodeFinding) {
  const key = `${finding.ruleId}:${finding.line}:${finding.snippet}`;
  if (findings.some((item) => `${item.ruleId}:${item.line}:${item.snippet}` === key)) return;
  findings.push(finding);
}

export function eslintFindings(code: string, filename = "snippet.jsx"): CodeFinding[] {
  let messages: Linter.LintMessage[] = [];
  try {
    messages = linter.verify(
      code,
      [
        {
          files: ["**/*.{js,jsx,ts,tsx}"],
          languageOptions: {
            parser: babelParser,
            parserOptions: {
              requireConfigFile: false,
              babelOptions: { presets: ["@babel/preset-react"] },
              ecmaVersion: "latest",
              sourceType: "module",
              ecmaFeatures: { jsx: true },
            },
          },
          plugins: { "jsx-a11y": jsxA11y },
          rules: {
            "jsx-a11y/alt-text": "error",
            "jsx-a11y/click-events-have-key-events": "error",
            "jsx-a11y/no-static-element-interactions": "error",
            "jsx-a11y/no-noninteractive-element-interactions": "error",
            "jsx-a11y/label-has-associated-control": "error",
            "jsx-a11y/anchor-is-valid": "error",
            "jsx-a11y/interactive-supports-focus": "error",
          },
        },
      ],
      { filename },
    );
  } catch {
    return [];
  }
  return messages
    .filter((message) => message.ruleId)
    .map((message) => {
      const known = WCAG[message.ruleId || ""] ?? {
        severity: "serious" as const,
        wcag: [],
        message: message.message,
      };
      return {
        ruleId: message.ruleId || "jsx-a11y",
        severity: known.severity,
        wcag: known.wcag,
        message: known.message,
        line: message.line,
        column: message.column,
        snippet: (code.split("\n")[message.line - 1] || "").trim().slice(0, 240),
        source: "eslint" as const,
      };
    });
}

export function staticFindings(code: string): CodeFinding[] {
  const findings: CodeFinding[] = [];
  const click = /<(div|span|p)\b[^>]*\bonClick\s*=/gi;
  for (const match of code.matchAll(click)) {
    const tag = code.slice(match.index ?? 0, (match.index ?? 0) + 400);
    const hasRole = /\brole\s*=\s*["'](?:button|link)/i.test(tag);
    const hasKey = /\bonKey(Down|Up|Press)\s*=/.test(tag);
    const focusable = /\btabIndex\s*=\s*["']?-?[0-9]+/.test(tag) && !/\btabIndex\s*=\s*["']?-1/.test(tag);
    if (hasRole && (hasKey || focusable)) continue;
    const pos = lineAt(code, match.index ?? 0);
    pushUnique(findings, {
      ruleId: "clickable-no-keyboard",
      severity: "critical",
      wcag: ["2.1.1", "4.1.2"],
      message: "A clickable div or span has no role and no keyboard support.",
      ...pos,
      source: "static",
    });
  }

  if (/outline\s*:\s*(none|0)\b/i.test(code) && !/outline\s*:\s*[^;]*solid/i.test(code.split("outline")[1] || "")) {
    const index = code.search(/outline\s*:\s*(none|0)\b/i);
    const pos = lineAt(code, index);
    const hasReplacement = /box-shadow\s*:\s*(?!none)/i.test(code) && /:focus/.test(code);
    if (!hasReplacement) {
      pushUnique(findings, {
        ruleId: "focus-outline-removed",
        severity: "serious",
        wcag: ["2.4.7"],
        message: "Focus outline is removed and no other visible focus style is defined.",
        ...pos,
        source: "static",
      });
    }
  }

  const stylePairs = code.matchAll(
    /(?:color|background(?:Color)?)\s*[:=]\s*["']?(#[0-9a-fA-F]{3,6}|rgba?\([^)]+\))/g,
  );
  const colors: { name: string; value: string; index: number }[] = [];
  for (const match of stylePairs) {
    const name = /background/i.test(match[0]) ? "background" : "color";
    colors.push({ name, value: match[1], index: match.index ?? 0 });
  }
  for (let i = 0; i < colors.length; i += 1) {
    const current = colors[i];
    const pair = colors.find(
      (item, index) => index !== i && item.name !== current.name && Math.abs(item.index - current.index) < 180,
    );
    if (!pair || current.name !== "color") continue;
    const ratio = contrastRatio(current.value, pair.value);
    if (ratio !== null && ratio < 4.5) {
      const pos = lineAt(code, current.index);
      pushUnique(findings, {
        ruleId: "color-contrast",
        severity: "serious",
        wcag: ["1.4.3"],
        message: `Literal colors contrast at ${ratio.toFixed(2)}:1, below the 4.5:1 AA threshold for normal text.`,
        ...pos,
        source: "static",
      });
    }
  }

  const inputs = code.matchAll(/<(input|textarea|select)\b[^>]*>/gi);
  for (const match of inputs) {
    const tag = match[0];
    const type = (tag.match(/\btype\s*=\s*["']([^"']+)/i)?.[1] || "").toLowerCase();
    if (["hidden", "button", "submit", "reset"].includes(type)) continue;
    const id = tag.match(/\bid\s*=\s*["']([^"']+)/i)?.[1];
    const labelled =
      /\baria-label\s*=/.test(tag) ||
      /\baria-labelledby\s*=/.test(tag) ||
      (id ? new RegExp(`<label\\b[^>]*\\bhtmlFor\\s*=\\s*["']${id}["']`, "i").test(code) : false) ||
      (id ? new RegExp(`<label\\b[^>]*\\bfor\\s*=\\s*["']${id}["']`, "i").test(code) : false);
    const placeholderOnly = /\bplaceholder\s*=/.test(tag) && !labelled;
    if (!labelled && (placeholderOnly || !/\bplaceholder\s*=/.test(tag))) {
      const pos = lineAt(code, match.index ?? 0);
      pushUnique(findings, {
        ruleId: "placeholder-only-label",
        severity: "critical",
        wcag: ["1.3.1", "3.3.2", "4.1.2"],
        message: placeholderOnly
          ? "The field uses a placeholder instead of a label."
          : "The field has no programmatic label.",
        ...pos,
        source: "static",
      });
    }
  }

  const images = code.matchAll(/<(img|Image)\b[^>]*>/gi);
  for (const match of images) {
    const tag = match[0];
    if (/\balt\s*=\s*["'][^"']+["']/.test(tag)) continue;
    if (/\balt\s*=\s*["']["']/.test(tag) || !/\balt\s*=/.test(tag)) {
      const meaningful = /product|hero|photo|banner/i.test(tag) || /\balt\s*=\s*["']["']/.test(tag);
      if (!meaningful && /\balt\s*=/.test(tag)) continue;
      const pos = lineAt(code, match.index ?? 0);
      pushUnique(findings, {
        ruleId: "meaningful-empty-alt",
        severity: "serious",
        wcag: ["1.1.1"],
        message: /\balt\s*=/.test(tag)
          ? "The image alt is empty, so assistive technology will skip it."
          : "The image has no alt attribute.",
        ...pos,
        source: "static",
      });
    }
  }

  return findings;
}

export function analyzeCode(code: string, filename = "snippet.jsx"): CodeFinding[] {
  const findings = [...eslintFindings(code, filename), ...staticFindings(code)];
  const seen = new Set<string>();
  return findings.filter((finding) => {
    const key = `${finding.ruleId}:${finding.line}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function jsxToHtml(code: string): string {
  const returned = code.match(/return\s*\(([\s\S]*)\)\s*;?\s*}/);
  const body = returned?.[1] ?? code;
  return body
    .replace(/className=/g, "class=")
    .replace(/htmlFor=/g, "for=")
    .replace(/\{`([^`]*)`\}/g, "$1")
    .replace(/\{"([^"]*)"\}/g, "$1")
    .replace(/\{'([^']*)'\}/g, "$1")
    .replace(/\son[A-Z][a-zA-Z]+=\{[^}]*\}/g, (attr) => {
      const name = attr.slice(1, attr.indexOf("=")).toLowerCase();
      return ` ${name}="true"`;
    })
    .replace(/style=\{\{[^}]*\}\}/g, "")
    .replace(/^\s*import .*$/gm, "")
    .replace(/^\s*export .*$/gm, "");
}

