"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { DiffView } from "@/components/diff-view";
import type { Issue, PullRequestRecord, Scan, Severity } from "@/lib/types";
import { formatCriterion } from "@/lib/wcag";
import { fixLabel } from "@/lib/labels";

const SEVERITIES: Severity[] = ["critical", "serious", "moderate", "minor"];

function severityLabel(severity: Severity): string {
  return severity.charAt(0).toUpperCase() + severity.slice(1);
}

/** Severity shown by shape and word, never colour alone. */
export function SeverityTag({ severity }: { severity: Severity }) {
  const path = { critical: "M6 1l5 9H1z", serious: "M6 1l5 5-5 5-5-5z", moderate: "M1 1h10v10H1z", minor: "M6 1a5 5 0 1 0 0.01 0z" }[severity];
  return (
    <span className={`sev ${severity}`}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
        <path d={path} fill="currentColor" />
      </svg>
      {severityLabel(severity)}
    </span>
  );
}

/**
 * Findings workspace (DESIGN.md section 6): a filterable list on the left, the selected finding's
 * evidence, impact, recommendation and approval on the right. All data and actions are the real scan
 * and the existing approve, revise and pull request routes.
 */
export function IssueBoard({ scan }: { scan: Scan }) {
  const [issues, setIssues] = useState(scan.issues);
  const [selectedId, setSelectedId] = useState(scan.issues[0]?.id ?? "");
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState("all");
  const [pr, setPr] = useState<PullRequestRecord | null>(scan.pr);
  const [prError, setPrError] = useState("");
  const [prPending, setPrPending] = useState(false);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const approvedCount = issues.filter((issue) => issue.approvedVersionId).length;
  const pages = [...new Set(issues.map((issue) => issue.pageUrl || scan.url))];
  const counts = useMemo(() => {
    const result: Record<Severity, number> = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    for (const issue of issues) result[issue.severity] += 1;
    return result;
  }, [issues]);
  const filtered = issues.filter((issue) => {
    if (severity !== "all" && issue.severity !== severity) return false;
    if (page !== "all" && (issue.pageUrl || scan.url) !== page) return false;
    if (query && !`${issue.help} ${issue.ruleId} ${issue.selector}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });
  const selected = filtered.find((issue) => issue.id === selectedId) ?? filtered[0] ?? null;

  function replaceIssue(next: Issue) {
    setIssues((current) => current.map((issue) => (issue.id === next.id ? next : issue)));
  }

  function select(id: string) {
    setSelectedId(id);
    // On narrow screens the detail sits below the list, so move focus to it.
    if (window.matchMedia("(max-width: 767px)").matches) requestAnimationFrame(() => detailHeading.current?.focus());
  }

  function clearFilters() {
    setSeverity("all");
    setQuery("");
    setPage("all");
  }

  async function openPr() {
    setPrError("");
    if (approvedCount === 0) {
      setPrError("Approve at least one fix before opening a pull request.");
      return;
    }
    setPrPending(true);
    try {
      const response = await fetch(`/api/scans/${scan.id}/pr`, { method: "POST" });
      const data = (await response.json()) as PullRequestRecord & { error?: string };
      if (!response.ok) {
        setPrError(data.error || "The pull request was not created.");
        return;
      }
      setPr(data);
    } catch {
      setPrError("The pull request was not created.");
    } finally {
      setPrPending(false);
    }
  }

  return (
    <div>
      <div className="fw">
        <div className="fw-list">
          <div className="fw-head">
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="issue-query">Search findings</label>
              <input id="issue-query" className="inp" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            <div className="filters" role="group" aria-label="Filter by severity">
              <button type="button" className="fbtn" aria-pressed={severity === "all"} onClick={() => setSeverity("all")}>
                All {issues.length}
              </button>
              {SEVERITIES.filter((item) => counts[item] > 0).map((item) => (
                <button key={item} type="button" className="fbtn" aria-pressed={severity === item} onClick={() => setSeverity(item)}>
                  {severityLabel(item)} {counts[item]}
                </button>
              ))}
            </div>
            {pages.length > 1 ? (
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="page-filter">Page</label>
                <select id="page-filter" className="inp" value={page} onChange={(event) => setPage(event.target.value)}>
                  <option value="all">All pages</option>
                  {pages.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <p className="hint" role="status">
              {filtered.length} of {issues.length} findings
            </p>
          </div>
          {filtered.length === 0 ? (
            <div style={{ padding: 16 }}>
              <p className="hint" style={{ marginBottom: 12 }}>
                No findings match these filters.
              </p>
              <button type="button" className="btn secondary sm" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="items" aria-label="Findings">
              {filtered.map((issue) => (
                <li key={issue.id}>
                  <button type="button" className="item" aria-current={selected?.id === issue.id ? "true" : undefined} onClick={() => select(issue.id)}>
                    <b>{issue.help}</b>
                    <span className="meta">
                      <SeverityTag severity={issue.severity} />
                      <code>{issue.selector}</code>
                    </span>
                    {issue.approvedVersionId ? (
                      <span className="meta">
                        <span className="pill okp">Fix approved</span>
                      </span>
                    ) : issue.needsReview ? (
                      <span className="meta">
                        <span className="pill plan">Needs human review</span>
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="fw-detail">
          {selected ? (
            <IssueDetail key={selected.id} issue={selected} scan={scan} headingRef={detailHeading} onChange={replaceIssue} />
          ) : (
            <p>Select a finding to see its evidence.</p>
          )}
        </div>
      </div>

      <section aria-labelledby="pr-heading" className="card" style={{ marginTop: 24 }}>
        <h2 id="pr-heading" style={{ fontSize: 20, lineHeight: "28px" }}>
          Pull request
        </h2>
        <p>
          {approvedCount} approved {approvedCount === 1 ? "fix" : "fixes"}. Approved fixes are collected into one pull request. The live site is not
          changed, and the base branch is not updated directly.
        </p>
        <div className="actions" style={{ margin: "12px 0" }}>
          <button type="button" className="btn primary" onClick={openPr} disabled={prPending} aria-busy={prPending}>
            {prPending ? <span className="spin" aria-hidden="true" /> : null}
            {pr ? "Update pull request" : "Open pull request"}
          </button>
        </div>
        {prError ? (
          <p role="alert" className="err">
            {prError}
          </p>
        ) : null}
        <p aria-live="polite" className="hint">
          {prPending ? "Preparing the pull request." : ""}
        </p>
        {pr ? (
          <div>
            <p>{pr.note}</p>
            <p>
              Branch <code>{pr.branch}</code>
              {pr.url ? (
                <>
                  {" "}
                  · <a href={pr.url}>Open the GitHub pull request</a>
                </>
              ) : (
                <>
                  {" "}
                  · <Link href={`/scans/${scan.id}/pr`}>Review the simulated pull request</Link>
                </>
              )}
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function IssueDetail({
  issue,
  scan,
  headingRef,
  onChange,
}: {
  issue: Issue;
  scan: Scan;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onChange: (issue: Issue) => void;
}) {
  const [viewId, setViewId] = useState(issue.versions[issue.versions.length - 1]?.id ?? "");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState<"run" | "approve" | null>(null);
  const viewed = issue.versions.find((version) => version.id === viewId) ?? issue.versions[0];
  const approved = issue.approvedVersionId === viewed?.id;
  const titleId = `issue-${issue.id}-title`;
  const notesId = `notes-${issue.id}`;
  const hintId = `notes-hint-${issue.id}`;
  const errorId = `notes-error-${issue.id}`;

  async function approve(versionId: string | null) {
    setError("");
    setPending("approve");
    try {
      const response = await fetch(`/api/scans/${scan.id}/issues/${issue.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId }),
      });
      const data = (await response.json()) as Issue & { error?: string };
      if (!response.ok || !data.id) {
        setError(data.error || "Could not update approval.");
        return;
      }
      onChange(data);
      setStatus(versionId ? "Approved. This fix will be included when you open the pull request." : "Approval removed. This fix will not be included.");
    } catch {
      setError("Could not update approval.");
    } finally {
      setPending(null);
    }
  }

  async function run(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = notes.trim();
    if (!trimmed) {
      setError("Add your own solution or notes before running.");
      return;
    }
    setError("");
    setPending("run");
    try {
      const response = await fetch(`/api/scans/${scan.id}/issues/${issue.id}/revise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: trimmed, baseVersionId: viewed?.id }),
      });
      const data = (await response.json()) as Issue & { error?: string };
      if (!response.ok || !data.versions) {
        setError(data.error || "Could not revise the fix.");
        return;
      }
      onChange(data);
      const latest = data.versions[data.versions.length - 1];
      setViewId(latest.id);
      setNotes("");
      setStatus("Revised solution ready. Review the new diff, then approve it if you want it in the pull request.");
      requestAnimationFrame(() => headingRef.current?.focus());
    } catch {
      setError("Could not revise the fix.");
    } finally {
      setPending(null);
    }
  }

  if (!viewed) return null;
  const label = fixLabel(viewed, issue);

  return (
    <article aria-labelledby={titleId} aria-busy={pending !== null}>
      <h2 id={titleId} ref={headingRef} tabIndex={-1}>
        {issue.help}
      </h2>
      <div className="dmeta">
        <SeverityTag severity={issue.severity} />
        <span>{issue.wcag.length ? issue.wcag.map(formatCriterion).join(", ") : "WCAG criterion not mapped"}</span>
        <span>{issue.source === "axe" ? "axe-core" : "Custom check"}</span>
      </div>

      <section className="card" aria-labelledby={`${issue.id}-evidence`}>
        <h3 id={`${issue.id}-evidence`}>Evidence</h3>
        <table className="vt">
          <tbody>
            <tr>
              <th scope="row">Page</th>
              <td>{issue.pageUrl || scan.url}</td>
            </tr>
            <tr>
              <th scope="row">Element</th>
              <td>
                <code>{issue.selector}</code>
              </td>
            </tr>
            <tr>
              <th scope="row">Rule</th>
              <td>
                <code>{issue.ruleId}</code>
              </td>
            </tr>
            <tr>
              <th scope="row">Confidence</th>
              <td>{issue.needsReview ? "Low: needs human review" : "High"}</td>
            </tr>
          </tbody>
        </table>
        {issue.screenshot ? (
          <figure style={{ margin: "16px 0 0" }}>
            {/* Data-URL crops from the scanner; the image optimizer cannot fetch them. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={issue.screenshot} alt="Cropped screenshot of the affected element." style={{ maxWidth: "100%", border: "1px solid var(--line)", borderRadius: 8 }} />
            <figcaption className="hint">Crop of the element the check flagged.</figcaption>
          </figure>
        ) : (
          <p className="hint" style={{ marginTop: 12 }}>
            No screenshot crop for this element.
          </p>
        )}
        <p className="flabel" style={{ margin: "16px 0 6px" }}>
          Markup
        </p>
        <pre className="ev" tabIndex={0} aria-label={`Markup of ${issue.selector}`}>
          {issue.html}
        </pre>
      </section>

      <section className="card" aria-labelledby={`${issue.id}-impact`}>
        <h3 id={`${issue.id}-impact`}>User impact</h3>
        {issue.explanation.warning ? <p role="status">{issue.explanation.warning}</p> : null}
        <div lang="en">
          <p>
            <strong>What’s wrong. </strong>
            {issue.explanation.en.what}
          </p>
          <p>
            <strong>Who it affects. </strong>
            {issue.explanation.en.who}
          </p>
          <p>
            <strong>Why it matters under BFSG and the EAA. </strong>
            {issue.explanation.en.why}
          </p>
        </div>
        <h4 lang="de" className="flabel" style={{ margin: "16px 0 8px" }}>
          Erklärung auf Deutsch
        </h4>
        <div lang="de">
          <p>
            <strong>Was falsch ist. </strong>
            {issue.explanation.de.what}
          </p>
          <p>
            <strong>Wen es betrifft. </strong>
            {issue.explanation.de.who}
          </p>
          <p>
            <strong>Warum es nach BFSG und EAA wichtig ist. </strong>
            {issue.explanation.de.why}
          </p>
        </div>
      </section>

      <section className="card" aria-labelledby={`${issue.id}-solution`}>
        <h3 id={`${issue.id}-solution`}>Recommendation</h3>
        <p data-testid="fix-label">
          <span className="label-badge">{label.label}</span>
          {label.detail}
        </p>
        <p>{viewed.summary}</p>
        {viewed.warning ? <p role="status">{viewed.warning}</p> : null}
        <DiffView diff={viewed.diff} label={`Code diff for ${issue.help}`} />
      </section>

      <section className="card" aria-labelledby={`${issue.id}-validation`}>
        <h3 id={`${issue.id}-validation`}>Validation</h3>
        <p>
          <span className="pill fx">Not validated</span> This suggestion has not been re-tested. Run the check again after the change is live to see
          whether the finding is gone.
        </p>
      </section>

      <section className="card" aria-labelledby={`${issue.id}-actions`}>
        <h3 id={`${issue.id}-actions`}>Next steps</h3>
        <div className="actions">
          <button
            type="button"
            className="btn primary"
            aria-pressed={approved}
            aria-label={approved ? `Approved: ${issue.help}` : `Approve: ${issue.help}`}
            disabled={pending !== null}
            onClick={() => approve(viewed.id)}
          >
            {pending === "approve" ? <span className="spin" aria-hidden="true" /> : null}
            {approved ? "Approved" : "Approve"}
          </button>
          {issue.approvedVersionId ? (
            <button type="button" className="btn secondary" disabled={pending !== null} onClick={() => approve(null)}>
              Remove approval
            </button>
          ) : null}
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          {approved ? "This version will go into the pull request." : "This version is not approved. Nothing changes until you approve it."}
        </p>

        <h4 className="flabel" style={{ margin: "20px 0 8px" }} id={`${issue.id}-history`}>
          Version history
        </h4>
        <ol className="versions" aria-labelledby={`${issue.id}-history`}>
          {issue.versions.map((version, index) => (
            <li key={version.id}>
              <button type="button" aria-current={version.id === viewed.id ? "true" : undefined} onClick={() => setViewId(version.id)}>
                {version.source === "proposed" ? "Proposed solution" : `Revision ${index}`} ({fixLabel(version, issue).label})
                {issue.approvedVersionId === version.id ? " (approved)" : ""}
                {version.notes ? <span className="hint"> Notes: {version.notes}</span> : null}
              </button>
            </li>
          ))}
        </ol>

        <form onSubmit={run} style={{ marginTop: 20 }}>
          <div className="field">
            <label htmlFor={notesId}>Add your own solution or notes</label>
            <textarea
              id={notesId}
              name="notes"
              className="inp"
              rows={4}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              aria-describedby={error ? `${hintId} ${errorId}` : hintId}
              aria-invalid={error ? true : undefined}
            />
            <p id={hintId} className="hint">
              Run sends this note with the issue and the fix you are looking at. You can approve the new diff or edit again.
            </p>
            {error ? (
              <p id={errorId} role="alert" className="err">
                {error}
              </p>
            ) : null}
          </div>
          <button
            type="submit"
            className="btn secondary"
            aria-label={pending === "run" ? `Running a revised fix for ${issue.help}` : `Run a revised fix for ${issue.help}`}
            disabled={pending !== null}
            aria-busy={pending === "run"}
          >
            {pending === "run" ? <span className="spin" aria-hidden="true" /> : null}
            {pending === "run" ? "Running" : "Run"}
          </button>
        </form>
        <p aria-live="polite" className="hint" style={{ marginTop: 8 }}>
          {status}
        </p>
      </section>
    </article>
  );
}
