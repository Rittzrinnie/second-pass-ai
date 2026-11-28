/* eslint-disable @typescript-eslint/no-unused-vars */
/* Loaded as text and evaluated in the browser. Not a module import. */
function collectCustomFindings() {
  const findings = [];

  function cssPath(el) {
    if (el.id) return "#" + CSS.escape(el.id);
    if (el instanceof HTMLInputElement && el.name) {
      return 'input[name="' + CSS.escape(el.name) + '"]';
    }
    if (el.classList.contains("product-image")) return "img.product-image";
    if (el.classList.contains("pay")) return ".pay";
    const parts = [];
    let node = el;
    while (node && node.nodeType === 1 && node.tagName !== "HTML") {
      let part = node.tagName.toLowerCase();
      if (node.classList.length) {
        part += "." + [...node.classList].slice(0, 2).map((name) => CSS.escape(name)).join(".");
      }
      const parent = node.parentElement;
      if (parent) {
        const tag = node.tagName;
        const same = [...parent.children].filter((child) => child.tagName === tag);
        if (same.length > 1) part += ":nth-of-type(" + (same.indexOf(node) + 1) + ")";
      }
      parts.unshift(part);
      if (parts.length > 4) break;
      node = parent;
    }
    return parts.join(" > ");
  }

  function snippet(el) {
    return el.outerHTML.replace(/\s+/g, " ").slice(0, 500);
  }

  function ignored(el) {
    return Boolean(el.closest("nextjs-portal, [data-nextjs-dev-overlay]"));
  }

  const interactiveRoles = new Set([
    "button",
    "link",
    "checkbox",
    "switch",
    "tab",
    "menuitem",
    "option",
    "radio",
  ]);

  for (const el of document.querySelectorAll("div, span, p, li")) {
    if (ignored(el) || !el.hasAttribute("onclick")) continue;
    const role = (el.getAttribute("role") || "").toLowerCase();
    const tabIndex = el.getAttribute("tabindex");
    const focusable = tabIndex !== null && Number(tabIndex) >= 0;
    const keyed =
      el.hasAttribute("onkeydown") || el.hasAttribute("onkeyup") || el.hasAttribute("onkeypress");
    if (interactiveRoles.has(role) || focusable || keyed) continue;
    findings.push({
      ruleId: "clickable-no-keyboard",
      source: "custom",
      wcag: ["2.1.1", "4.1.2"],
      severity: "critical",
      help: "Clickable element is not keyboard accessible",
      description:
        "This element has a click handler but no role, no tabindex, and no keyboard handler. People who do not use a pointer cannot operate it.",
      selector: cssPath(el),
      html: snippet(el),
    });
  }

  function accessibleName(el) {
    if ((el.getAttribute("aria-label") || "").trim()) return true;
    const labelledby = el.getAttribute("aria-labelledby");
    if (labelledby) {
      const text = labelledby
        .split(/\s+/)
        .map((id) => {
          const target = document.getElementById(id);
          return target ? target.textContent || "" : "";
        })
        .join("")
        .trim();
      if (text) return true;
    }
    if (el.id) {
      const explicit = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      if (explicit && (explicit.textContent || "").trim()) return true;
    }
    const wrapping = el.closest("label");
    if (wrapping) {
      const clone = wrapping.cloneNode(true);
      clone.querySelectorAll("input, textarea, select").forEach((node) => node.remove());
      if ((clone.textContent || "").trim()) return true;
    }
    return false;
  }

  for (const field of document.querySelectorAll("input, textarea, select")) {
    if (ignored(field)) continue;
    const type = (field.getAttribute("type") || "").toLowerCase();
    if (["hidden", "button", "submit", "reset", "image"].includes(type)) continue;
    if (field.disabled) continue;
    if (accessibleName(field)) continue;
    findings.push({
      ruleId: "placeholder-only-label",
      source: "custom",
      wcag: ["1.3.1", "3.3.2", "4.1.2"],
      severity: "critical",
      help: "Field has a placeholder instead of a label",
      description:
        "The field has no label element, aria-label, or aria-labelledby. Placeholder text disappears while typing and is not a reliable name.",
      selector: cssPath(field),
      html: snippet(field),
    });
  }

  for (const img of document.querySelectorAll("img")) {
    if (ignored(img)) continue;
    if (img.getAttribute("alt") !== "") continue;
    if ((img.getAttribute("aria-label") || "").trim()) continue;
    if (img.getAttribute("aria-hidden") === "true" || img.closest('[aria-hidden="true"]')) continue;
    const hint = (img.className + " " + img.id + " " + (img.getAttribute("src") || "")).toLowerCase();
    const looksContent = /product|hero|banner|photo|gallery|item|merchandise/.test(hint);
    const rect = img.getBoundingClientRect();
    const large = (rect.width >= 100 && rect.height >= 100) || (img.width >= 100 && img.height >= 100);
    const link = img.closest("a[href]");
    let imageIsTheLink = false;
    if (link) {
      const clone = link.cloneNode(true);
      clone.querySelectorAll("img").forEach((node) => node.remove());
      imageIsTheLink = !(clone.textContent || "").trim();
    }
    if (!looksContent && !large && !imageIsTheLink) continue;
    findings.push({
      ruleId: "meaningful-empty-alt",
      source: "custom",
      wcag: ["1.1.1"],
      severity: "serious",
      help: "Meaningful image has an empty text alternative",
      description:
        'The image has alt="", so assistive technology treats it as decorative. Its size, context, or link makes it look like content.',
      selector: cssPath(img),
      html: snippet(img),
    });
  }

  for (const err of document.querySelectorAll(".error, .field-error, [role='alert']")) {
    if (ignored(err)) continue;
    const text = (err.textContent || "").trim();
    if (!text) continue;
    const id = err.id;
    if (id) {
      const escaped = CSS.escape(id);
      const linked = document.querySelector(
        '[aria-describedby~="' + escaped + '"], [aria-errormessage="' + escaped + '"]',
      );
      if (linked) continue;
    }
    findings.push({
      ruleId: "error-not-associated",
      source: "custom",
      wcag: ["1.3.1", "3.3.1"],
      severity: "serious",
      help: "Error message is not linked to its field",
      description:
        "The message is visible, but no field points to it with aria-describedby or aria-errormessage. Screen reader users may not hear why the field failed.",
      selector: cssPath(err),
      html: snippet(err),
    });
  }

  function ruleRemovesOutline(style) {
    const css = style.cssText.toLowerCase();
    if (/outline-style\s*:\s*(none|hidden)/.test(css)) return true;
    if (/outline-width\s*:\s*0(px)?\b/.test(css)) return true;
    if (/outline\s*:\s*(none|0)\b/.test(css)) return true;
    return false;
  }

  const suppressors = [];
  function walk(rules) {
    for (const rule of [...rules]) {
      if (rule instanceof CSSStyleRule) {
        if (/focus/.test(rule.selectorText) && ruleRemovesOutline(rule.style)) {
          suppressors.push(rule.selectorText);
        }
      } else if ("cssRules" in rule && rule.cssRules) {
        walk(rule.cssRules);
      }
    }
  }
  for (const sheet of [...document.styleSheets]) {
    try {
      walk(sheet.cssRules);
    } catch {
      /* Cross-origin stylesheets are not readable. */
    }
  }

  function indicatorVisible(el) {
    const cs = getComputedStyle(el);
    const width = parseFloat(cs.outlineWidth);
    const transparent = cs.outlineColor === "transparent" || cs.outlineColor === "rgba(0, 0, 0, 0)";
    const outlineOk =
      cs.outlineStyle !== "none" && cs.outlineStyle !== "hidden" && width >= 1 && !transparent;
    const shadow = Boolean(cs.boxShadow) && cs.boxShadow !== "none";
    return outlineOk || shadow;
  }

  if (suppressors.length) {
    const focusable = [...document.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]")].filter(
      (el) => {
        if (ignored(el) || el.tabIndex < 0) return false;
        if ("disabled" in el && el.disabled) return false;
        const cs = getComputedStyle(el);
        return cs.display !== "none" && cs.visibility !== "hidden";
      },
    );
    const previous = document.activeElement;
    for (const el of focusable) {
      try {
        el.focus({ preventScroll: true, focusVisible: true });
      } catch {
        el.focus({ preventScroll: true });
      }
      const matched = suppressors.some((selector) => {
        try {
          return el.matches(selector);
        } catch {
          return false;
        }
      });
      if (matched && !indicatorVisible(el)) {
        findings.push({
          ruleId: "focus-outline-removed",
          source: "custom",
          wcag: ["2.4.7"],
          severity: "serious",
          help: "Focus outline is removed with no visible replacement",
          description:
            "Author CSS sets outline to none or 0 on focus, and the focused element has no visible outline or box-shadow.",
          selector: cssPath(el),
          html: snippet(el),
        });
      }
    }
    if (previous && typeof previous.focus === "function") {
      previous.focus({ preventScroll: true });
    }
  }

  return findings;
}
