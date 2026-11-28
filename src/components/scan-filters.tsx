"use client";

import { useMemo, useState } from "react";
import { IssueBoard } from "@/components/issue-board";
import { Label } from "@/components/ui/label";
import type { Scan } from "@/lib/types";

export function ScanFilters({ scan }: { scan: Scan }) {
  const [severity, setSeverity] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState("all");
  const pages = [...new Set(scan.issues.map((issue) => issue.pageUrl || scan.url))];
  const filtered = useMemo(
    () => ({
      ...scan,
      issues: scan.issues.filter((issue) => {
        if (severity !== "all" && issue.severity !== severity) return false;
        if (page !== "all" && (issue.pageUrl || scan.url) !== page) return false;
        if (query && !`${issue.help} ${issue.ruleId} ${issue.selector}`.toLowerCase().includes(query.toLowerCase())) return false;
        return true;
      }),
    }),
    [scan, severity, query, page],
  );
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1">
          <Label htmlFor="severity-filter">Severity</Label>
          <select id="severity-filter" className="h-11 border-2 border-[#3f3a34] bg-white px-2" value={severity} onChange={(event) => setSeverity(event.target.value)}>
            <option value="all">All</option>
            <option value="critical">Critical</option>
            <option value="serious">Serious</option>
            <option value="moderate">Moderate</option>
            <option value="minor">Minor</option>
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="page-filter">Page</Label>
          <select id="page-filter" className="h-11 border-2 border-[#3f3a34] bg-white px-2" value={page} onChange={(event) => setPage(event.target.value)}>
            <option value="all">All pages</option>
            {pages.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="issue-query">Filter text</Label>
          <input id="issue-query" className="h-11 border-2 border-[#3f3a34] bg-white px-2" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>
      <p>{filtered.issues.length} of {scan.issues.length} issues. Low-confidence fixes are marked for human review and are not applied automatically.</p>
      {filtered.issues.length === 0 ? <p>No issues match these filters.</p> : <IssueBoard scan={filtered} />}
    </div>
  );
}
