CREATE TABLE IF NOT EXISTS "user" (
  id text PRIMARY KEY,
  name text,
  email text UNIQUE,
  "emailVerified" timestamp,
  image text
);

CREATE TABLE IF NOT EXISTS "account" (
  "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  type text NOT NULL,
  provider text NOT NULL,
  "providerAccountId" text NOT NULL,
  refresh_token text,
  access_token text,
  expires_at integer,
  token_type text,
  scope text,
  id_token text,
  session_state text,
  PRIMARY KEY (provider, "providerAccountId")
);

CREATE TABLE IF NOT EXISTS "session" (
  "sessionToken" text PRIMARY KEY,
  "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  expires timestamp NOT NULL
);

CREATE TABLE IF NOT EXISTS "verificationToken" (
  identifier text NOT NULL,
  token text NOT NULL,
  expires timestamp NOT NULL,
  PRIMARY KEY (identifier, token)
);

CREATE TABLE IF NOT EXISTS "authenticator" (
  "credentialID" text NOT NULL UNIQUE,
  "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  "providerAccountId" text NOT NULL,
  "credentialPublicKey" text NOT NULL,
  counter integer NOT NULL,
  "credentialDeviceType" text NOT NULL,
  "credentialBackedUp" boolean NOT NULL,
  transports text,
  PRIMARY KEY ("userId", "credentialID")
);

CREATE TABLE IF NOT EXISTS workspace (
  id text PRIMARY KEY,
  name text NOT NULL,
  notify_email text,
  created_at timestamp NOT NULL
);

CREATE TABLE IF NOT EXISTS membership (
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  role text NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS invite (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL,
  created_at timestamp NOT NULL
);

CREATE TABLE IF NOT EXISTS site (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
  name text NOT NULL,
  url text NOT NULL,
  schedule text NOT NULL,
  verification_token text NOT NULL,
  verified_at timestamp,
  github_repo text,
  github_installation_id text,
  page_limit integer NOT NULL,
  dismiss_cookie_banner integer NOT NULL,
  auth_cookie text,
  auth_header text,
  created_at timestamp NOT NULL,
  last_scan_at timestamp,
  next_scan_at timestamp
);

CREATE TABLE IF NOT EXISTS scan (
  id text PRIMARY KEY,
  workspace_id text REFERENCES workspace(id) ON DELETE CASCADE,
  site_id text REFERENCES site(id) ON DELETE SET NULL,
  user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  url text NOT NULL,
  status text NOT NULL,
  kind text NOT NULL,
  created_at timestamp NOT NULL,
  error text,
  pr jsonb
);

CREATE TABLE IF NOT EXISTS scan_page (
  id text PRIMARY KEY,
  scan_id text NOT NULL REFERENCES scan(id) ON DELETE CASCADE,
  url text NOT NULL,
  issue_count integer NOT NULL
);

CREATE TABLE IF NOT EXISTS issue (
  id text PRIMARY KEY,
  scan_id text NOT NULL REFERENCES scan(id) ON DELETE CASCADE,
  page_url text NOT NULL,
  rule_id text NOT NULL,
  source text NOT NULL,
  wcag jsonb NOT NULL,
  severity text NOT NULL,
  help text NOT NULL,
  description text NOT NULL,
  selector text NOT NULL,
  html text NOT NULL,
  screenshot text,
  explanation jsonb NOT NULL,
  approved_version_id text,
  patch_id text,
  confidence text NOT NULL,
  needs_review integer NOT NULL
);

CREATE TABLE IF NOT EXISTS fix_version (
  id text PRIMARY KEY,
  issue_id text NOT NULL REFERENCES issue(id) ON DELETE CASCADE,
  source text NOT NULL,
  origin text NOT NULL,
  created_at timestamp NOT NULL,
  notes text,
  summary text NOT NULL,
  before_code text NOT NULL,
  after_code text NOT NULL,
  diff text NOT NULL,
  language text NOT NULL,
  patch_id text,
  warning text
);

CREATE TABLE IF NOT EXISTS explanation_cache (
  key text PRIMARY KEY,
  payload jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS code_check (
  id text PRIMARY KEY,
  workspace_id text REFERENCES workspace(id) ON DELETE CASCADE,
  filename text NOT NULL,
  created_at timestamp NOT NULL,
  finding_count integer NOT NULL
);

CREATE TABLE IF NOT EXISTS repo_check (
  id text PRIMARY KEY,
  workspace_id text REFERENCES workspace(id) ON DELETE SET NULL,
  repo text NOT NULL,
  pr_number integer NOT NULL,
  sha text NOT NULL,
  introduced integer NOT NULL,
  fixed integer NOT NULL,
  recurring integer NOT NULL,
  patterns jsonb NOT NULL,
  created_at timestamp NOT NULL
);

CREATE TABLE IF NOT EXISTS api_token (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  created_at timestamp NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limit (
  key text PRIMARY KEY,
  window_start timestamp NOT NULL,
  count integer NOT NULL
);
