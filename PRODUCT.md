# Second Pass: product

Second Pass helps designers and front-end developers find common accessibility barriers early, understand them in plain English and German, and turn them into reviewed fixes. It supports teams working towards the BFSG (Barrierefreiheitsstärkungsgesetz) and the European Accessibility Act. It does not confirm conformance and is not legal advice.

## What exists today

- **URL scan.** Chromium renders a page and runs axe-core (WCAG 2.0/2.1/2.2 A and AA tags) plus custom checks: removed focus outlines, empty alt on meaningful images, placeholder-only labels, clickable elements with no keyboard access, and error text not tied to a field.
- **Plain-language explanations** in English and German: what is wrong, who is affected, why it matters.
- **Suggested fixes with a review gate.** Every fix starts as a proposal. A person approves one version, or asks for a revision with notes. Nothing reaches a pull request without approval.
- **Pull requests.** With a connected GitHub App repository, high-confidence matches are committed on an `a11y/fixes-*` branch. Without one, the result is a simulated pull request.
- **One-page report and PDF.**
- **Code Check** for snippets and the `/api/v1/code-check` API for CI.
- **Connected sites** with ownership verification, schedules, and deploy-triggered rescans.

## Honest labelling (shipped)

Every place a fix or pull request appears (UI, API responses, report, PDF) says what it is:

| Label | Meaning |
| --- | --- |
| **Template suggestion** | Prepared from a saved pattern for this kind of issue, not from the customer's source code. Needs review and testing. |
| **AI draft suggestion** | Drafted by a language model (only when an AI key is configured). Needs review and testing. |
| **Simulated** | A pull request that was not pushed anywhere. The live site and its repository were not changed. |
| **Pull request on GitHub** | Opened on the customer's repository from approved changes only. Still needs review before merging. |

API payloads carry the same information: issues returned by approve and revise include `fixLabel` on every version, and the pull request route returns `label` with `kind`, `label` and `detail`.

## Legal wording (shipped)

The product disclaimer reviewed by our lawyer appears, in German and English, next to every scan result, every report page, the pull request page and in the PDF. Its text lives only in `src/lib/disclaimer.ts`.

Copy never uses the phrases on the avoid list (for example "certified", "BFSG-konform", "EAA-compliant", "100 % barrierefrei", "rechtssicher", "guaranteed", seals or badges). A test fails the build if one appears in UI code or the README. Safe phrasing: "automated screening based on WCAG 2.1 AA / EN 301 549", "helps you work towards the BFSG", "finds common barriers early", "checklist for manual review".

## Coverage requirement

Automated tools catch only about 30–50 % of accessibility issues. Second Pass must cover as much as it can, show exactly what it covered, and never claim full coverage. Every report includes a manual checklist for what automation cannot judge.

### Every page

- Discover pages from `sitemap.xml` (including sitemap indexes) **and** an internal link crawl, same origin only.
- The report lists every page that was **scanned** and every page that was **skipped**, with the reason (page cap reached, blocked by robots or SSRF guard, redirect off-site, non-HTML, error, timeout).
- The free tier has a page cap (planned: 10 pages). Paid tiers raise it. The cap is shown, never hidden.

### Every interactive state

Static checks of the initial render miss most barriers in widgets. The scanner must open and check:

- navigation menus and disclosure buttons (open and closed),
- tabs (each panel),
- dialogs and modals (open, focus trap, Escape, focus return),
- dropdowns, comboboxes and selects,
- forms after an **empty submit**, so error messages, `aria-invalid` and error association are checked.

### Keyboard, zoom, reflow and themes

- Keyboard-only navigation: tab order reaches every interactive element, no keyboard traps, skip link works.
- Visible focus on every focusable element (computed outline or box-shadow difference between focused and unfocused).
- 200 % zoom: no loss of content or function.
- Reflow at 320 CSS px width (mobile): no horizontal scrolling for text content.
- Dark mode (`prefers-color-scheme: dark`): contrast checked again.

### Authenticated scans

- Customers may provide **test credentials** for a test account so pages behind login can be scanned.
- **Read-only by default**: the scanner does not submit forms that change data (other than the empty-submit probe, which sends nothing) and does not click destructive controls. Write actions need an explicit opt-in per site.
- Credentials are stored encrypted, never shown again after entry, and never logged.

### Figma

- Evaluate **every frame and every component variant** (default, hover, focus, disabled, error).
- Check contrast, text size, target size (24×24 CSS px minimum, WCAG 2.5.8), focus order (from layer order or annotations) and labels (names for icon-only controls, form labels).

### Honest limits

- Reports state that automated checks find only some issues (about 30–50 %).
- Every report includes a **manual checklist** (keyboard walk-through, screen reader pass, meaningful alt text, captions, plain language, consistent navigation, timing, and similar).
- A clean result is never presented as "accessible" or "conformant".

## Live scan progress (planned, built with the crawl)

While a scan runs, the user sees a progress bar with the percentage done and the current activity, for example **"Page 3 of 12 — checking menus"**.

- Accessible: `role="progressbar"`, `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`, an accessible name, and a polite live region (`aria-live="polite"`) that announces activity changes without flooding screen readers (announce on page change and phase change, not on every percent).
- Driven by progress stored **server-side** for the scan and **polled** (or streamed) by the page, so it survives reloads and works on serverless.
- Built alongside the crawl in the next step.

## Roadmap

1. **Labelling and disclaimer** (done).
2. **Full-site crawl, interactive states and live progress** (next): see the coverage requirement and ARCHITECTURE.md.
3. **Keyboard, focus, zoom, reflow and dark mode checks.**
4. **Authenticated scans** with test credentials, read-only by default.
5. **Figma evaluation and Figma plugin.** Read frames and variants through the Figma REST API with a customer token; a plugin shows findings on the canvas. Read-only.
6. **Access levels: read-only vs read/write.** Every integration (website, GitHub, Figma) starts read-only. Read/write (opening pull requests, committing to a branch) needs an explicit grant per integration, never pushes to the default branch, and can be revoked.
7. **Independent validation.** After a fix is merged and deployed, rescan the live page and mark the issue as resolved only if the check now passes. Fixes are never marked "done" from the diff alone. Optionally a human expert review as a separate, clearly labelled service.
8. **Visual before/after.** Screenshot of the element before and after the fix (from the preview or the redeployed site) shown side by side, so designers can see the visual impact.
9. **PWA**, installable, with offline access to past reports. **Stretch: Chrome extension** that scans the current tab, including pages behind the user's own login, without sending credentials to us.
10. **Custom MCP server** exposing scans, issues, fix suggestions and the checklist to AI coding tools, read-only by default; write actions (approve, open PR) need a token scope.
11. **Conformance support**:
    - **EN 301 549 mapping**: every finding and checklist item mapped to EN 301 549 clauses (chapter 9 for web, 11 for software) and WCAG success criteria.
    - **Manual checklist** per site with status (not checked, passes, fails, not applicable), owner and notes.
    - **Evidence tracking**: attach screenshots, test notes, screen reader recordings and dates to checklist items.
    - **Draft Barrierefreiheitserklärung** (accessibility statement) generated from scan results and checklist answers, with the lawyer's safeguards:
      - marked **ENTWURF / DRAFT** until the customer ticks a box confirming they reviewed it and remain responsible;
      - never preselects "fully conformant"; the default is **"partially conformant"**;
      - the draft-statement disclaimer (DE/EN, from the legal guidance) is shown in the editor but kept out of the published statement;
      - the market surveillance authority field is filled in by the customer (usually the MLBF in Magdeburg);
      - the feedback contact and the date of the last review are required fields.

## Not a runtime dependency

Grok Bot (the assistant used to build and operate this project) is **not** part of the product at runtime. The hosted app runs on Vercel, Neon Postgres and Chromium only. The optional `XAI_API_KEY` for AI explanations is unset; without it, saved fixtures are used.
