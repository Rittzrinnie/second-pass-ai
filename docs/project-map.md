# Second Pass project map

Next.js app. A folder under `src/app` is a URL. `src/lib` is the engine. `src/components` is the screen pieces. `src/db` is the Postgres schema.

## Root

- `package.json` names the app `second-pass`, the commands (`dev`, `build`, `test`, `lint`, `db:migrate`, `check`), and the `secondpass` CLI.
- `package-lock.json` pins library versions.
- `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `components.json` configure TypeScript, Next.js, lint, Tailwind, and the UI kit.
- `vercel.json` schedules a daily call to `/api/cron/scan`.
- `drizzle.config.ts` and `drizzle/0001_init.sql` are the database config and the first migration.
- `.env.example` lists every environment variable with empty values. Copy it to `.env.local`. Do not commit real keys.
- `.gitignore` excludes env files, dependencies, build output, local data, and keys.
- `README.md` is the setup guide.
- `bin/secondpass.mjs` and `bin/cli.ts` are the `npx secondpass check` command.

## `src/app` — pages and HTTP routes

- `layout.tsx`, `globals.css` — shell, navigation, light periwinkle theme.
- `page.tsx` — home: workspace summary when signed in, and a one-off scan form.
- `sign-in/page.tsx` — GitHub OAuth and email magic link, when those secrets are set.
- `code/page.tsx` — Code Check editor.
- `sites/page.tsx`, `sites/new/page.tsx`, `sites/[id]/page.tsx` — site list, connect flow, and one site.
- `settings/page.tsx` — invites, API tokens, notification address.
- `scans/[id]/page.tsx` — issue review with filters, Approve, and Run.
- `scans/[id]/report/page.tsx` — one-page screening report.
- `scans/[id]/pr/page.tsx` and `pr/preview/page.tsx` — pull request and patched preview.
- `demo/lindenmarkt` and `demo/lindenmarkt-fixed` — sample shop used as a fixture.
- `about/page.tsx`, `not-found.tsx`.
- `api/auth/[...nextauth]` — Auth.js.
- `api/scan` — start a scan.
- `api/sites`, `api/sites/[id]`, `verify`, `scan`, `deploy` — connect, verify, scan, and deploy hook.
- `api/scans/...` — approve, revise, pull request, HTML report, PDF.
- `api/code-checks` — save a Code Check into the review flow.
- `api/v1/code-check` — API for the CLI and CI.
- `api/cron/scan` — scheduled re-scans.
- `api/webhooks/github` and `api/webhooks/vercel` — pull-request review and deploy scans.
- `api/demo/checkout` — sample shop payment endpoint. It discards the body.

## `src/components`

- `scan-form.tsx`, `scan-filters.tsx`, `issue-board.tsx`, `diff-view.tsx` — scan and review.
- `code-editor.tsx` — live Code Check.
- `connect-form.tsx`, `site-form.tsx` — connect a site and verify it.
- `main-nav.tsx`, `shop-frame.tsx`, `print-button.tsx`.
- `ui/` — button, input, label, textarea, card, badge.

## `src/lib` and `src/db`

See `docs/architecture.md`.

## Other folders

- `demo-repo/lindenmarkt` and `demo-repo/lindenmarkt-fixed` — HTML and CSS the sample pull request patches.
- `public/` — static files, including the sample product image.
- `tests/` — scanner, library, and product tests.
- `drizzle/` — SQL migration.
