import { boolean, integer, jsonb, pgTable, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => [primaryKey({ columns: [account.provider, account.providerAccountId] })],
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (token) => [primaryKey({ columns: [token.identifier, token.token] })],
);

export const authenticators = pgTable(
  "authenticator",
  {
    credentialID: text("credentialID").notNull().unique(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    providerAccountId: text("providerAccountId").notNull(),
    credentialPublicKey: text("credentialPublicKey").notNull(),
    counter: integer("counter").notNull(),
    credentialDeviceType: text("credentialDeviceType").notNull(),
    credentialBackedUp: boolean("credentialBackedUp").notNull(),
    transports: text("transports"),
  },
  (authenticator) => [primaryKey({ columns: [authenticator.userId, authenticator.credentialID] })],
);

export const workspaces = pgTable("workspace", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  notifyEmail: text("notify_email"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
});

export const memberships = pgTable(
  "membership",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.userId] })],
);

export const invites = pgTable("invite", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
});

export const sites = pgTable("site", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  url: text("url").notNull(),
  schedule: text("schedule").notNull(),
  verificationToken: text("verification_token").notNull(),
  verifiedAt: timestamp("verified_at", { mode: "date" }),
  githubRepo: text("github_repo"),
  githubInstallationId: text("github_installation_id"),
  pageLimit: integer("page_limit").notNull(),
  dismissCookieBanner: integer("dismiss_cookie_banner").notNull(),
  authCookie: text("auth_cookie"),
  authHeader: text("auth_header"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  lastScanAt: timestamp("last_scan_at", { mode: "date" }),
  nextScanAt: timestamp("next_scan_at", { mode: "date" }),
});

export const scans = pgTable("scan", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }),
  siteId: text("site_id").references(() => sites.id, { onDelete: "set null" }),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  url: text("url").notNull(),
  status: text("status").notNull(),
  kind: text("kind").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  error: text("error"),
  pr: jsonb("pr"),
  expiresAt: timestamp("expires_at", { mode: "date" }),
  tokensUsed: integer("tokens_used").notNull().default(0),
  reportDownloads: integer("report_downloads").notNull().default(0),
  scope: text("scope").notNull().default("page"),
});

export const scanPages = pgTable("scan_page", {
  id: text("id").primaryKey(),
  scanId: text("scan_id")
    .notNull()
    .references(() => scans.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  issueCount: integer("issue_count").notNull(),
});

export const issues = pgTable("issue", {
  id: text("id").primaryKey(),
  scanId: text("scan_id")
    .notNull()
    .references(() => scans.id, { onDelete: "cascade" }),
  pageUrl: text("page_url").notNull(),
  ruleId: text("rule_id").notNull(),
  source: text("source").notNull(),
  wcag: jsonb("wcag").notNull(),
  severity: text("severity").notNull(),
  help: text("help").notNull(),
  description: text("description").notNull(),
  selector: text("selector").notNull(),
  html: text("html").notNull(),
  screenshot: text("screenshot"),
  explanation: jsonb("explanation").notNull(),
  approvedVersionId: text("approved_version_id"),
  patchId: text("patch_id"),
  confidence: text("confidence").notNull(),
  needsReview: integer("needs_review").notNull(),
});

export const fixVersions = pgTable("fix_version", {
  id: text("id").primaryKey(),
  issueId: text("issue_id")
    .notNull()
    .references(() => issues.id, { onDelete: "cascade" }),
  source: text("source").notNull(),
  origin: text("origin").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  notes: text("notes"),
  summary: text("summary").notNull(),
  before: text("before_code").notNull(),
  after: text("after_code").notNull(),
  diff: text("diff").notNull(),
  language: text("language").notNull(),
  patchId: text("patch_id"),
  warning: text("warning"),
});

export const explanationCache = pgTable("explanation_cache", {
  key: text("key").primaryKey(),
  payload: jsonb("payload").notNull(),
});

export const codeChecks = pgTable("code_check", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  findingCount: integer("finding_count").notNull(),
});

export const repoChecks = pgTable("repo_check", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").references(() => workspaces.id, { onDelete: "set null" }),
  repo: text("repo").notNull(),
  prNumber: integer("pr_number").notNull(),
  sha: text("sha").notNull(),
  introduced: integer("introduced").notNull(),
  fixed: integer("fixed").notNull(),
  recurring: integer("recurring").notNull(),
  patterns: jsonb("patterns").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
});

export const apiTokens = pgTable("api_token", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  tokenHash: text("token_hash").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
}, (table) => [unique().on(table.tokenHash)]);

export const rateLimits = pgTable("rate_limit", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { mode: "date" }).notNull(),
  count: integer("count").notNull(),
});
