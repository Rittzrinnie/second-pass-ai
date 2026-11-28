export type Severity = "critical" | "serious" | "moderate" | "minor";

export type Schedule = "daily" | "weekly" | "on_deploy";

export type PlainText = {
  what: string;
  who: string;
  why: string;
};

export type Explanation = {
  en: PlainText;
  de: PlainText;
  origin: "fixture" | "grok";
  warning?: string;
};

export type FixVersion = {
  id: string;
  source: "proposed" | "revised";
  origin: "fixture" | "grok";
  createdAt: string;
  notes: string | null;
  summary: string;
  before: string;
  after: string;
  diff: string;
  language: "html" | "css" | "tsx";
  patchId: string | null;
  warning?: string;
};

export type Issue = {
  id: string;
  ruleId: string;
  source: "axe" | "custom";
  wcag: string[];
  severity: Severity;
  help: string;
  description: string;
  selector: string;
  html: string;
  screenshot: string | null;
  explanation: Explanation;
  versions: FixVersion[];
  approvedVersionId: string | null;
  patchId: string | null;
  pageUrl?: string;
  confidence?: "high" | "low";
  needsReview?: boolean;
};

export type PullRequestFile = {
  path: string;
  diff: string;
};

export type PullRequestRecord = {
  createdAt: string;
  mode: "simulated" | "github";
  title: string;
  body: string;
  diff: string;
  url: string | null;
  branch: string;
  base: string;
  files: PullRequestFile[];
  approvedIssueIds: string[];
  note: string;
  previewHtml: string | null;
  previewCss: string | null;
};

export type Scan = {
  id: string;
  siteId: string | null;
  url: string;
  createdAt: string;
  status: "complete" | "failed";
  error?: string;
  issues: Issue[];
  pr: PullRequestRecord | null;
};

export type Site = {
  id: string;
  name: string;
  url: string;
  schedule: Schedule;
  createdAt: string;
  lastScanId: string | null;
  lastScanAt: string | null;
  nextScanAt: string | null;
};

export type Database = {
  sites: Site[];
  scans: Scan[];
  explanationCache: Record<string, Explanation>;
};

export type RawFinding = {
  ruleId: string;
  source: "axe" | "custom";
  wcag: string[];
  severity: Severity;
  help: string;
  description: string;
  selector: string;
  html: string;
};

export type ShopFiles = {
  html: string;
  css: string;
};
