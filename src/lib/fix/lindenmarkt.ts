import fs from "fs";
import path from "path";
import type { Issue, ShopFiles } from "@/lib/types";

export const DEMO_REPO_DIR = path.join(process.cwd(), "demo-repo", "lindenmarkt");
export const DEMO_FIXED_DIR = path.join(process.cwd(), "demo-repo", "lindenmarkt-fixed");

export const EMAIL_INPUT =
  '<input type="email" name="email" placeholder="Email" aria-invalid="true" />';
export const EMAIL_INPUT_LINKED =
  '<input type="email" name="email" placeholder="Email" aria-invalid="true" aria-describedby="email-error" />';
export const EMAIL_LABELED =
  '<label for="email">Email</label>\n  <input id="email" type="email" name="email" autocomplete="email" aria-invalid="true" />';
export const EMAIL_LABELED_LINKED =
  '<label for="email">Email</label>\n  <input id="email" type="email" name="email" autocomplete="email" aria-invalid="true" aria-describedby="email-error" />';
export const EMAIL_FIELD_ONLY =
  '<input id="email" type="email" name="email" autocomplete="email" aria-invalid="true" />';

export const CARD_INPUT =
  '<input type="text" name="card" placeholder="Card number" inputmode="numeric" aria-invalid="true" />';
export const CARD_INPUT_LINKED =
  '<input type="text" name="card" placeholder="Card number" inputmode="numeric" aria-invalid="true" aria-describedby="card-error" />';
export const CARD_LABELED =
  '<label for="card">Card number</label>\n  <input id="card" type="text" name="card" inputmode="numeric" autocomplete="cc-number" aria-invalid="true" />';
export const CARD_LABELED_LINKED =
  '<label for="card">Card number</label>\n  <input id="card" type="text" name="card" inputmode="numeric" autocomplete="cc-number" aria-invalid="true" aria-describedby="card-error" />';
export const CARD_FIELD_ONLY =
  '<input id="card" type="text" name="card" inputmode="numeric" autocomplete="cc-number" aria-invalid="true" />';

export const PRODUCT_BEFORE =
  '<img class="product-image" src="/demo/linden-honey.svg" alt="" width="320" height="240" />';
export const PRODUCT_AFTER =
  '<img class="product-image" src="/demo/linden-honey.svg" alt="Glass jar of linden honey with a cloth cover" width="320" height="240" />';

export const PAY_BEFORE = '<div class="pay" onclick="void(0)">Pay</div>';
export const PAY_AFTER = '<button type="submit" class="pay">Pay</button>';

export const PAY_CSS_BEFORE = `.pay {
  background: #6b6b6b;
  color: #8a8a8a;
  padding: 0.75rem 1.25rem;
  min-height: 2.75rem;
  min-width: 5rem;
  display: inline-block;
  cursor: pointer;
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  border: none;
  margin-top: 0.5rem;
}`;

export const PAY_CSS_AFTER = `.pay {
  background: #08342c;
  color: #ffffff;
  padding: 0.75rem 1.25rem;
  min-height: 2.75rem;
  min-width: 5rem;
  display: inline-block;
  cursor: pointer;
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  border: 2px solid #08342c;
  margin-top: 0.5rem;
}`;

export const FOCUS_CSS_BEFORE = `.checkout :focus,
.checkout :focus-visible {
  outline: none !important;
  box-shadow: none !important;
}`;

export const FOCUS_CSS_AFTER = `.checkout :focus-visible {
  outline: 3px solid #08342c !important;
  outline-offset: 3px !important;
}`;

export type PatchDef = {
  id: string;
  file: "src/checkout.html" | "src/checkout.css";
  language: "html" | "css";
  summary: string;
  before: string;
  after: string;
};

export const PATCHES: Record<string, PatchDef> = {
  "product-alt": {
    id: "product-alt",
    file: "src/checkout.html",
    language: "html",
    summary:
      "Give the product photo a text alternative that says what is in the picture. An empty alt hides it from assistive technology.",
    before: PRODUCT_BEFORE,
    after: PRODUCT_AFTER,
  },
  "email-label": {
    id: "email-label",
    file: "src/checkout.html",
    language: "html",
    summary:
      "Add a visible Email label tied to the field with for and id. Remove the placeholder-only name.",
    before: EMAIL_INPUT,
    after: EMAIL_LABELED,
  },
  "card-label": {
    id: "card-label",
    file: "src/checkout.html",
    language: "html",
    summary:
      "Add a visible Card number label tied to the field with for and id. Remove the placeholder-only name.",
    before: CARD_INPUT,
    after: CARD_LABELED,
  },
  "email-error": {
    id: "email-error",
    file: "src/checkout.html",
    language: "html",
    summary:
      "Connect the email error to the field with aria-describedby so assistive technology can read the message with the input.",
    before: EMAIL_INPUT,
    after: EMAIL_INPUT_LINKED,
  },
  "card-error": {
    id: "card-error",
    file: "src/checkout.html",
    language: "html",
    summary:
      "Connect the card error to the field with aria-describedby so assistive technology can read the message with the input.",
    before: CARD_INPUT,
    after: CARD_INPUT_LINKED,
  },
  "pay-button": {
    id: "pay-button",
    file: "src/checkout.html",
    language: "html",
    summary:
      "Use a submit button for Pay so it has a role, is in the tab order, and can be activated with Enter or Space.",
    before: PAY_BEFORE,
    after: PAY_AFTER,
  },
  "pay-contrast": {
    id: "pay-contrast",
    file: "src/checkout.css",
    language: "css",
    summary:
      "Change the Pay colors to white text on a dark green background so the contrast is above the WCAG 2.2 AA 4.5:1 ratio.",
    before: PAY_CSS_BEFORE,
    after: PAY_CSS_AFTER,
  },
  "focus-outline": {
    id: "focus-outline",
    file: "src/checkout.css",
    language: "css",
    summary:
      "Remove outline: none and show a 3px solid focus ring. Keyboard users need to see which control is active.",
    before: FOCUS_CSS_BEFORE,
    after: FOCUS_CSS_AFTER,
  },
};

export function patchIdFor(finding: {
  ruleId: string;
  selector: string;
  html: string;
}): string | null {
  const blob = `${finding.selector} ${finding.html}`.toLowerCase();
  if (finding.ruleId === "meaningful-empty-alt") return "product-alt";
  if (finding.ruleId === "clickable-no-keyboard") return "pay-button";
  if (finding.ruleId === "focus-outline-removed") return "focus-outline";
  if (finding.ruleId === "color-contrast" && blob.includes("pay")) return "pay-contrast";
  if (
    (finding.ruleId === "label" || finding.ruleId === "placeholder-only-label") &&
    blob.includes("email")
  ) {
    return "email-label";
  }
  if (
    (finding.ruleId === "label" || finding.ruleId === "placeholder-only-label") &&
    blob.includes("card")
  ) {
    return "card-label";
  }
  if (finding.ruleId === "error-not-associated" && blob.includes("email")) return "email-error";
  if (finding.ruleId === "error-not-associated" && blob.includes("card")) return "card-error";
  return null;
}

export function readShop(dir: string): ShopFiles {
  return {
    html: fs.readFileSync(path.join(dir, "src", "checkout.html"), "utf8"),
    css: fs.readFileSync(path.join(dir, "src", "checkout.css"), "utf8"),
  };
}

function addDescribedBy(tag: string, id: string): string {
  if (tag.includes(`aria-describedby="${id}"`)) return tag;
  return tag.replace("aria-invalid=\"true\" />", `aria-invalid="true" aria-describedby="${id}" />`);
}

export function applyEmailLabel(html: string): string {
  if (html.includes('<label for="email">')) return html;
  if (html.includes(EMAIL_INPUT_LINKED)) return html.replace(EMAIL_INPUT_LINKED, EMAIL_LABELED_LINKED);
  if (html.includes(EMAIL_INPUT)) return html.replace(EMAIL_INPUT, EMAIL_LABELED);
  return html;
}

export function applyCardLabel(html: string): string {
  if (html.includes('<label for="card">')) return html;
  if (html.includes(CARD_INPUT_LINKED)) return html.replace(CARD_INPUT_LINKED, CARD_LABELED_LINKED);
  if (html.includes(CARD_INPUT)) return html.replace(CARD_INPUT, CARD_LABELED);
  return html;
}

export function applyEmailError(html: string): string {
  if (html.includes('aria-describedby="email-error"')) return html;
  if (html.includes(EMAIL_FIELD_ONLY)) return html.replace(EMAIL_FIELD_ONLY, addDescribedBy(EMAIL_FIELD_ONLY, "email-error"));
  if (html.includes(EMAIL_INPUT)) return html.replace(EMAIL_INPUT, EMAIL_INPUT_LINKED);
  return html;
}

export function applyCardError(html: string): string {
  if (html.includes('aria-describedby="card-error"')) return html;
  if (html.includes(CARD_FIELD_ONLY)) return html.replace(CARD_FIELD_ONLY, addDescribedBy(CARD_FIELD_ONLY, "card-error"));
  if (html.includes(CARD_INPUT)) return html.replace(CARD_INPUT, CARD_INPUT_LINKED);
  return html;
}

export function applyProposedPatch(files: ShopFiles, patchId: string): ShopFiles {
  const html = files.html;
  const css = files.css;
  switch (patchId) {
    case "product-alt":
      return { html: html.replace(PRODUCT_BEFORE, PRODUCT_AFTER), css };
    case "email-label":
      return { html: applyEmailLabel(html), css };
    case "card-label":
      return { html: applyCardLabel(html), css };
    case "email-error":
      return { html: applyEmailError(html), css };
    case "card-error":
      return { html: applyCardError(html), css };
    case "pay-button":
      return { html: html.includes(PAY_AFTER) ? html : html.replace(PAY_BEFORE, PAY_AFTER), css };
    case "pay-contrast":
      return { html, css: css.includes("#08342c") && css.includes("color: #ffffff") ? css : css.replace(PAY_CSS_BEFORE, PAY_CSS_AFTER) };
    case "focus-outline":
      return { html, css: css.includes("outline: 3px solid #08342c") ? css : css.replace(FOCUS_CSS_BEFORE, FOCUS_CSS_AFTER) };
    default:
      return files;
  }
}

function commentSafe(note: string | null): string {
  return (note ?? "").replace(/--/g, "—").replace(/\*\//g, "").slice(0, 280);
}

function applyRevised(files: ShopFiles, version: Issue["versions"][number]): ShopFiles {
  if (version.language === "css") {
    if (files.css.includes(version.before)) {
      return { html: files.html, css: files.css.replace(version.before, version.after) };
    }
    return {
      html: files.html,
      css: `${files.css}\n/* Reviewer note not applied automatically: ${commentSafe(version.notes)} */\n`,
    };
  }
  if (files.html.includes(version.before)) {
    return { html: files.html.replace(version.before, version.after), css: files.css };
  }
  return {
    html: `${files.html}\n<!-- Reviewer note not applied automatically: ${commentSafe(version.notes)} -->\n`,
    css: files.css,
  };
}

export function applyApprovedFixes(files: ShopFiles, issues: Issue[]): ShopFiles {
  let next = { html: files.html, css: files.css };
  const approved = issues.filter((issue) => issue.approvedVersionId && issue.patchId);
  const revised = [];
  const proposed: string[] = [];
  for (const issue of approved) {
    const version = issue.versions.find((item) => item.id === issue.approvedVersionId);
    if (!version || !issue.patchId) continue;
    if (version.source === "revised") revised.push(version);
    else if (!proposed.includes(issue.patchId)) proposed.push(issue.patchId);
  }
  for (const version of revised) next = applyRevised(next, version);
  for (const patchId of proposed) next = applyProposedPatch(next, patchId);
  return next;
}
