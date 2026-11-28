# Second Pass: design

Second Pass is for designers and front-end developers. The interface must itself meet WCAG 2.1 AA and should be a good example of what it asks others to do.

## Principles

- **Say exactly what a result is.** Labels and the disclaimer are part of the design, not fine print.
- **Plain language first**, English and German, technical detail second.
- **Show coverage.** Always show what was checked and what was not.
- **Nothing changes without a person.** Approval is a visible, deliberate step.

## Visual language

- High contrast: near-black `#1a1a1a` on off-white, 2 px solid borders, no low-contrast greys for text.
- Label badges use a yellow fill (`#f4d35e`) with a black border and bold black text (contrast well above 4.5:1). The badge text is the label itself, so it never depends on colour alone.
- Focus is always visible (thick outline), never removed.
- Body text 16 px minimum, line height 1.5, targets at least 24×24 px (44×44 for primary actions).

## Labels

| Where | What the user sees |
| --- | --- |
| Issue board, proposed solution | Badge **Template suggestion** (or **AI draft suggestion**) plus one sentence: prepared from a saved pattern, not from your source code; review and test it. |
| Version history | Each entry shows its label in brackets. |
| Pull request page | Badge **Simulated**, heading prefixed "Simulated:", and "Nothing was pushed, and the live site was not changed." For real GitHub PRs: **Pull request on GitHub**. |
| Patch preview | "Simulated preview" note above the frame. |
| Report page and PDF | "Suggested fix" column with the label and "(approved)" where approved; a paragraph about suggested fixes; a pull request line with its label. |

## Disclaimer placement

The bilingual disclaimer (heading "About this result · Hinweis zu diesem Ergebnis", English paragraph `lang="en"`, German paragraph `lang="de"`) sits in a bordered box:

- on the scan results page, below the summary and above the issue list,
- on the report page and in the PDF,
- on the pull request page and below the patch preview.

The home page and Code Check show the English text; the footer carries a one-line summary. Copy follows the avoid list in PRODUCT.md.

## Live scan progress bar (planned, built with the crawl)

Shown on the scan page while a scan runs.

```
Scanning lindenmarkt.de
[███████████░░░░░░░░░░░]  48 %
Page 3 of 12 — checking menus
```

- Markup: a container with `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-valuenow` (integer percent), `aria-valuetext` ("48 %, page 3 of 12, checking menus") and an accessible name via `aria-labelledby` ("Scan progress").
- A separate visually present status line inside a `role="status"` / `aria-live="polite"` region announces **activity changes** (new page, new phase, finished, failed). It does not announce every percent change, to avoid noise.
- Not colour-only: the percentage and activity are always written out. The bar fill has at least 3:1 contrast against its track.
- `prefers-reduced-motion`: no animated stripes or easing, only discrete updates.
- Data comes from the server-side progress record, polled every 1–2 s; on reload the bar resumes from stored progress.
- On completion, focus is not moved automatically; the live region announces "Scan complete: 12 pages scanned, 2 skipped, 31 issues", and a link to the results appears.
- On failure, the region announces the reason in plain language and offers a retry.

## Coverage display (planned)

- Results page header: "Scanned 10 of 14 pages · 4 skipped (free tier cap)" with an expandable list of scanned and skipped pages and reasons.
- Each issue shows the state it was found in (for example "menu open", "after empty submit", "dark mode", "200 % zoom").
- A manual checklist tab sits beside automated results, with status per item and space for evidence.

## Figma (planned)

Findings are shown per frame and variant (default, hover, focus, disabled, error) with a thumbnail, the measured value and the threshold (for example "Contrast 3.1:1, needs 4.5:1").

## Draft accessibility statement (planned)

A form-based editor that shows **ENTWURF / DRAFT** as a banner and watermark until the customer ticks the review and responsibility box. The conformance status field defaults to "partially conformant" and never preselects "fully conformant". The authority field is empty for the customer to fill in. The draft-statement disclaimer is shown in the editor and excluded from the published text.
