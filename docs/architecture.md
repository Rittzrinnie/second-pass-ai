# Second Pass architecture

Second Pass screens pages and front-end code for accessibility. A result is an automated screening, not legal advice, and the product never says a result conforms. The current, complete architecture and security model is in [../ARCHITECTURE.md](../ARCHITECTURE.md).

## Persistence

Drizzle talks to Postgres (`DATABASE_URL`). `drizzle/0001_init.sql` creates the tables. `npm run db:migrate` applies that file.

Stored records include users, sessions, workspaces, memberships, invites, sites, scans, pages, issues, fix versions, explanation cache, code checks, repository quality rows, API tokens, and rate limits. `src/lib/persist.ts` is the read and write layer the pages use.

`src/lib/store.ts` is the earlier JSON store. Routes no longer use it when `DATABASE_URL` is set.

## Accounts

Auth.js (`src/auth.ts`) issues a JWT session. GitHub OAuth is enabled when `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` are set. Email magic links use Resend when `RESEND_API_KEY` and `EMAIL_FROM` are set. The first sign-in creates a workspace. An invite matches the email and adds the person as a member.

Sites and scans that belong to a workspace are visible only to members of that workspace. A one-off public scan has no workspace and is rate limited.

## Scanning

`performScan` in `src/lib/scan-service.ts` discovers pages, opens Chromium, and stores the result.

Page discovery (`src/lib/crawl.ts`) reads `sitemap.xml` when it exists, otherwise same-origin links. The default limit for a connected site is 10.

The browser (`src/lib/scanner/scan.ts`) uses Playwright locally. When `VERCEL` is set it uses `@sparticuz/chromium` and `playwright-core`. `CHROMIUM_PATH` can point at another binary. Optional cookie-banner dismissal and an optional cookie or header are applied when the site record has them.

Checks are axe-core (WCAG 2.0, 2.1, and 2.2 A/AA tags) plus custom checks: removed focus outlines, empty alt on meaningful images, placeholder-only labels, clickable elements with no keyboard access, and error text that is not tied to a field.

Explanations are English and German. Grok is used when `XAI_API_KEY` is set. Otherwise the saved fixtures are used. Results are cached.

Ownership of a connected site is a meta tag or a DNS TXT record (`src/lib/verify-site.ts`). Scheduled scans run only after verification.

## Fixes and pull requests

Each issue has a proposed diff. Approve accepts one version. Run sends notes and stores a new version. Nothing is added to a pull request before Approve.

A connected GitHub App repository is searched by selector, class, and text (`src/lib/source-match.ts`). A high-confidence match is committed on `a11y/fixes-*` and opened as a pull request. A low-confidence match is described in the pull request and is not applied. The app refuses to push to `main`, `master`, or the configured base branch.

Without GitHub App credentials, the Lindenmarkt sample still produces a simulated pull request from `demo-repo/lindenmarkt`.

## Code Check

`src/lib/code-check/analyze.ts` runs `eslint-plugin-jsx-a11y` and static checks for `outline: none`, literal color contrast, click handlers, labels, and empty alt. The editor posts to `/api/v1/code-check`, which also renders the snippet and runs axe when Chromium is available.

`POST /api/v1/code-check` is the API for CI and for a future editor extension. `npx secondpass check` calls the same analysis locally, or the API with `--api` and `--token`.

GitHub pull request events comment on added lines and record issues introduced, fixed, and recurring.

## Schedules and mail

`GET /api/cron/scan` rescans verified sites that are due. It expects `Authorization: Bearer $CRON_SECRET` in production. New issues can be emailed through Resend.

`POST /api/webhooks/github` reviews pull requests and can rescan a verified site. `POST /api/webhooks/vercel` rescans after a successful deployment when the repository matches a site.

## Screening score

`screeningScore` subtracts a weight per issue from 100. It is a screening number, not a conformance result.
