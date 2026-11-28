# Second Pass: architecture

This is the current architecture, the security model and the plan for the next step. The older notes in `docs/architecture.md` and `docs/project-map.md` describe individual modules in more detail.

## Runtime

- **Next.js 15 (App Router), React 19**, deployed on **Vercel (Hobby)** with Deployment Protection (Vercel Authentication) on all deployments.
- **Neon Postgres** through Drizzle (`postgres-js`). Schema in `src/db/schema.ts`, SQL in `drizzle/`.
- **Auth.js v5** with JWT sessions. GitHub OAuth and email links are enabled only when their env vars are set.
- **Chromium**: `@sparticuz/chromium` with `playwright-core` on Vercel, Playwright locally. The binary is traced into the scan functions through `outputFileTracingIncludes` in `next.config.ts`.
- **axe-core** plus custom checks in `src/lib/scanner/custom-checks.ts`.
- **No runtime dependency on Grok Bot.** Grok Bot built and operates the project but is not called by the app. AI explanations use the xAI API only if `XAI_API_KEY` is set (it is unset); otherwise saved fixtures are used.

## Request flow for a URL scan

1. `POST /api/scan` checks the rate limit, resolves the URL (`resolveScanUrl`) and rejects unsafe targets (`BlockedUrlError` → 400).
2. `performScan` (`src/lib/scan-service.ts`) discovers pages (`src/lib/crawl.ts`, page limit 1 for anonymous scans, up to 10 for connected sites) and calls `scanUrl` per page.
3. `scanUrl` (`src/lib/scanner/scan.ts`) opens a browser context with service workers blocked, installs the network guard, navigates while following redirects itself, rejects off-site or unsafe redirects (`ScanRedirectError` → 422), then runs axe-core and the custom checks.
4. Findings become issues with English and German explanations and a proposed fix (`src/lib/fix`). The scan, pages and issues are stored.
5. The response carries the scan id. Anonymous scans also get a per-scan access token.

The Lindenmarkt demo is served inside the browser context from `demo-repo/` (`src/lib/scanner/demo-fixture.ts`), so it works behind Deployment Protection without a bypass secret.

## Labels and disclaimer

- `src/lib/labels.ts` decides how a fix or pull request is labelled: **Template suggestion**, **AI draft suggestion**, **Simulated** or **Pull request on GitHub**. The UI (`issue-board.tsx`, report, PR and preview pages), the downloadable report and PDF (`src/lib/report/render.ts`) and the API (approve, revise and pr routes) all use it, so the label cannot drift between surfaces.
- `src/lib/disclaimer.ts` holds the lawyer-reviewed disclaimer in German and English and the avoid list. `src/components/product-disclaimer.tsx` renders it on the scan, report, pull request and patch preview pages; `render.ts` puts it in the report and PDF.
- `tests/labels-disclaimer.test.ts` checks the labels, the disclaimer in the report HTML, the component on each page, and that no avoid-list phrase appears in `src/` or the README.

## Security model (current)

### Access to scans

- Each scan has an access token: `HMAC-SHA256(AUTH_SECRET, "scan-access:" + id)`, base64url (`src/lib/access.ts`). It is never stored.
- Anonymous scans: the token is returned once in the JSON response and set as an HttpOnly, Secure, SameSite=Lax cookie `sp_scan_<id>`. API routes also accept the `x-scan-token` header; pages read only the cookie.
- Workspace scans need a signed-in member of that workspace. Personal scans need their owner.
- Any denial returns **404**, so scan ids cannot be probed.
- Roles: members can read and edit (approve, revise, open PRs); only owners can delete sites, invite people and manage API tokens.
- Anonymous users can only create **simulated** pull requests.

### Outbound requests (SSRF)

- `src/lib/net-guard.ts` allows only `http`/`https`, ports 80 and 443, no credentials in URLs, no single-label or internal names. After DNS resolution it blocks private, loopback, link-local, CGNAT, benchmark, multicast, reserved, cloud metadata and IPv6 local ranges, including IPv4 embedded in IPv6.
- In Chromium, `installNetworkGuard` checks **every** request (documents, scripts, images, XHR). Redirects are followed one hop at a time with each hop checked (max 5). WebSockets are closed and service workers blocked.
- Server-side fetches for crawling and ownership verification use `safeFetch`, which applies the same checks per redirect hop.
- The PDF renderer and the Code Check renderer block all network access; they render only HTML we generated.

### Secrets and platform

- `AUTH_SECRET`, `CRON_SECRET` and `DATABASE_URL` are Vercel environment variables (sensitive); they are never printed or committed. `.vercel/` is gitignored.
- GitHub App tokens are minted per installation (`githubToken(fetch, installationId)`) without changing `process.env`.
- `/api/cron/scan` needs `Authorization: Bearer $CRON_SECRET`.
- Deployment Protection keeps every deployment private; verification uses `vercel curl`, never bypass secrets in scan URLs.

### Remaining risks

- **No sign-in provider is configured** on the hosted app, so workspaces, sites and real GitHub pull requests are not usable there yet; only anonymous scans are.
- **Anonymous scan tokens are bearer tokens.** Anyone with the link plus cookie or token can read the scan. There is no expiry or revocation short of rotating `AUTH_SECRET` (which invalidates all of them).
- **DNS rebinding** between our check and Chromium's own resolution is reduced (every request is re-checked) but not eliminated, because Chromium resolves names itself.
- **Rate limiting** is per IP in Postgres; it is basic and could be bypassed with many IPs. There is no CAPTCHA.
- **Scanning third-party sites**: anonymous users can scan any public URL (one page). Connected-site schedules require ownership verification, one-off scans do not.
- **Rendered page content** (screenshots, HTML snippets) from scanned sites is stored and shown back; snippets are escaped, but stored data could contain personal data from the scanned page.
- **Bad record**: scan `scan_a2953bc83398` (a Vercel login page) is still in the database; there is no delete route for scans yet.
- **Hobby plan** keeps no runtime logs, which limits incident analysis. Function duration is capped, which limits crawl size per invocation.
- **Legal**: the disclaimer and wording are lawyer bot guidance; a fixed-fee review by a German IT/UWG lawyer is still needed before launch.

## Planned: crawl, interactive states and live progress (next step, not built)

### Crawl design

1. **Seed**: the start URL, then `robots.txt` `Sitemap:` lines, `/sitemap.xml` and sitemap indexes (nested up to 2 levels, max 5,000 URLs read), all via `safeFetch`.
2. **Link crawl**: breadth-first over same-origin `<a href>` links from rendered pages (Chromium, so client-rendered links count), normalised (strip fragments, sort known tracking parameters away, collapse trailing slashes), deduplicated, depth limit 3.
3. **Filters**: same origin only, HTML only (`content-type`), skip obvious files (pdf, images, archives), skip logout and destructive-looking links (`/logout`, `/delete`, `?action=`) by default, respect `robots.txt` disallow for our user agent.
4. **Page cap**: free tier 10 pages, configurable per plan. Pages over the cap are recorded as **skipped (cap reached)**, never silently dropped.
5. **Record per page**: status `scanned | skipped | failed`, reason, HTTP status, final URL after redirects, issue count, duration.
6. **Execution on serverless**: a scan is split into batches (for example 2–3 pages per invocation) so each stays inside the function time limit. A scan record holds the queue and cursor; each batch persists results and progress, then the next batch is triggered (by the polling client calling `POST /api/scans/[id]/continue`, which is idempotent and locked per scan). No paid queue service.
7. **Interactive states per page** (after the static pass): find candidates by role and attributes (`aria-expanded`, `aria-haspopup`, `role=tab`, `dialog`, `<details>`, `<select>`, comboboxes, forms). For each, act through Playwright (click, keyboard Enter/Space/Escape), wait for DOM settle, re-run axe scoped to the changed region, then restore state (reload if needed). Forms: click submit with empty fields, never fill or send data, block the resulting navigation or non-GET request through the network guard, then check errors. Each finding records the state it was found in (for example "menu open").
8. **Later passes** (step 3 of the roadmap): keyboard walk, focus visibility, 200 % zoom, 320 px reflow, dark mode, each as a separate phase so progress can report it.

### Live progress design

- **Storage**: progress on the scan record: `status` (`queued | running | complete | failed`), `pagesTotal`, `pagesDone`, `phase` (`discovering | loading | static checks | checking menus | checking dialogs | checking forms | …`), `currentUrl`, `percent`, `updatedAt`. This **needs a schema change** (new columns or a `progress` jsonb on `scan`, plus status and reason on `scan_page`). Per the standing rule, the migration will be proposed for approval before it is written or run.
- **Updates**: the scanner writes progress at each page and phase change (throttled to at most about one write per second).
- **Delivery**: `GET /api/scans/[id]/progress` (same access rules as the scan, 404 on denial) returns the progress JSON. The page polls every 1–2 s while running (polling works on Vercel Hobby without long-lived connections); Server-Sent Events can replace it later.
- **UI**: see DESIGN.md (role=progressbar, aria-valuenow, polite live region).

### Authenticated scans (later)

Credentials encrypted with a key derived from `AUTH_SECRET` (or a separate key), used only inside the scan function, never returned by any API or written to logs. A login recipe (URL, field selectors) runs before the crawl. Read-only by default: non-GET requests after login are blocked by the network guard unless the site owner opts in.

### Figma (later)

Figma REST API with a customer-provided, read-only token: list frames and component sets, read variant properties, compute contrast from fills, text sizes, target sizes from bounds, focus order from layer order or annotations. Results use the same issue model and labels. A Figma plugin shows the same results on the canvas.

### MCP server (later)

A separate route exposing read tools (list scans, get issues, get checklist) authenticated with the existing API tokens, write tools (approve, open PR) behind a token scope.
