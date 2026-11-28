# Second Pass

Accessibility screening for design and front-end teams. Scan a page or a crawl, review issues in English and German, and open a pull request only after a person approves each fix. Code Check reviews JSX, HTML, and CSS in the editor, on pull requests, and from the CLI.

Second Pass screens web pages automatically for common barriers based on WCAG 2.1 AA / EN 301 549. Automated checks find only some issues, and many criteria need manual review. It does not confirm conformance and is not legal advice. Suggested fixes are labelled "Template suggestion", and pull requests made without a connected repository are labelled "Simulated". See [PRODUCT.md](PRODUCT.md), [ARCHITECTURE.md](ARCHITECTURE.md) and [DESIGN.md](DESIGN.md).

## Setup

```bash
npm install
npx playwright install chromium
cp .env.example .env.local
npm run db:migrate
npm run dev
```

The app listens on port 3847. Apply the SQL in `drizzle/0001_init.sql` against Neon or Supabase with the same `npm run db:migrate` command.

```bash
npm test
npm run build
npx secondpass check src/lib/code-check/sample.ts
```

`POST /api/v1/code-check` accepts `{ "code", "filename", "axe" }` and an optional `Authorization: Bearer` workspace token. That is the API a CI job or a future editor extension calls. `npx secondpass check <file> --api <origin> --token <token>` uses it. Without `--api`, the CLI runs static analysis and `eslint-plugin-jsx-a11y` locally.

## Secrets the owner provides

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (Neon or Supabase). |
| `AUTH_SECRET` | Auth.js session secret. |
| `AUTH_URL` | Public origin, for example `https://your-app.vercel.app`. |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | GitHub OAuth app for sign-in. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Magic-link sign-in and new-issue email. |
| `XAI_API_KEY` | Grok explanations and revised fixes. Optional `XAI_MODEL` (default `grok-4.7`) and `XAI_BASE_URL`. |
| `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_PRIVATE_KEY` | GitHub App that opens pull requests and reviews code. |
| `GITHUB_WEBHOOK_SECRET` | Verifies `POST /api/webhooks/github`. |
| `GITHUB_BASE_BRANCH` | Pull request base. Default `main`. The app refuses to push to it. |
| `CRON_SECRET` | Bearer token for `GET /api/cron/scan`. Required in production. |
| `VERCEL_WEBHOOK_SECRET` | Verifies `POST /api/webhooks/vercel`. |
| `APP_ORIGIN` | Origin scheduled scans use. |
| `CHROMIUM_PATH` | Optional. On Vercel, `@sparticuz/chromium` is used when `VERCEL` is set. |

Enable Fluid Compute on the Vercel project so scan routes can use their `maxDuration`.

## What the product does

- Workspaces with GitHub sign-in, email magic links, and email invites.
- Site connection with meta-tag or DNS TXT verification. Scheduled scans run only after verification. Unverified URLs can be scanned once, with a rate limit.
- Crawls from `sitemap.xml` or same-origin links. Default page limit is 10. Optional cookie-banner dismiss, and optional cookie or header for a later logged-in scan.
- axe-core plus custom checks, English and German explanations, Approve / notes / Run, and a pull request. High-confidence edits are committed on `a11y/fixes-*`. Low-confidence edits are marked for human review and are not applied. The default branch is never updated.
- Code Check in the app, GitHub pull request review comments, and the CLI/API. Repository checks record issues introduced, fixed, and recurring.
- Daily cron and GitHub or Vercel deploy webhooks re-scan verified sites. New issues can be emailed through Resend.
- Lindenmarkt (`/demo/lindenmarkt` and `/demo/lindenmarkt-fixed`) stays as a sample shop and the scanner test fixture.
