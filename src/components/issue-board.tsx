"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { DiffView } from "@/components/diff-view";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Issue, PullRequestRecord, Scan } from "@/lib/types";
import { formatCriterion } from "@/lib/wcag";
import { fixLabel } from "@/lib/labels";

function severityLabel(severity: Issue["severity"]): string {
  return severity.charAt(0).toUpperCase() + severity.slice(1);
}

export function IssueBoard({ scan }: { scan: Scan }) {
  const [issues, setIssues] = useState(scan.issues);
  const [pr, setPr] = useState<PullRequestRecord | null>(scan.pr);
  const [prError, setPrError] = useState("");
  const [prPending, setPrPending] = useState(false);
  const approvedCount = issues.filter((issue) => issue.approvedVersionId).length;

  function replaceIssue(next: Issue) {
    setIssues((current) => current.map((issue) => (issue.id === next.id ? next : issue)));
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
    <div className="grid gap-8">
      <p>
        For each issue, Approve accepts the fix you are looking at. To change it, write in Add your own solution or notes and press Run. Nothing is added to a pull request until you approve it.
      </p>
      <ol className="m-0 grid list-none gap-8 p-0">
        {issues.map((issue, index) => (
          <li key={issue.id}>
            <IssueCard issue={issue} number={index + 1} scanId={scan.id} onChange={replaceIssue} />
          </li>
        ))}
      </ol>
      <section aria-labelledby="pr-heading" className="grid gap-3 border-2 border-[#5c5346] bg-white p-4">
        <h2 id="pr-heading">Pull request</h2>
        <p>
          {approvedCount} approved {approvedCount === 1 ? "fix" : "fixes"}. Approved fixes are collected into one pull request. The live shop is not changed, and the base branch is not updated directly.
        </p>
        <Button type="button" onClick={openPr} aria-busy={prPending}>
          {pr ? "Update pull request" : "Open pull request"}
        </Button>
        {prError ? (
          <p role="alert" className="m-0 font-semibold text-[#5c1212]">
            {prError}
          </p>
        ) : null}
        <p aria-live="polite" className="m-0">
          {prPending ? "Preparing the pull request." : ""}
        </p>
        {pr ? (
          <div className="grid gap-2">
            <p className="m-0">{pr.note}</p>
            <p className="m-0">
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

function IssueCard({
  issue,
  number,
  scanId,
  onChange,
}: {
  issue: Issue;
  number: number;
  scanId: string;
  onChange: (issue: Issue) => void;
}) {
  const [viewId, setViewId] = useState(issue.versions[issue.versions.length - 1]?.id ?? "");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState<"run" | "approve" | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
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
      const response = await fetch(`/api/scans/${scanId}/issues/${issue.id}/approve`, {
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
      setStatus(
        versionId
          ? "Approved. This fix will be included when you open the pull request."
          : "Approval removed. This fix will not be included.",
      );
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
      const response = await fetch(`/api/scans/${scanId}/issues/${issue.id}/revise`, {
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

  return (
    <article aria-labelledby={titleId} aria-busy={pending !== null} className="grid gap-3 border-2 border-[#5c5346] bg-white p-4">
      <h2 id={titleId} ref={headingRef} tabIndex={-1}>
        {number}. {issue.help}
      </h2>
      <dl className="m-0 grid gap-2">
        <div>
          <dt className="font-semibold">Severity</dt>
          <dd className="m-0">{severityLabel(issue.severity)}</dd>
        </div>
        <div>
          <dt className="font-semibold">WCAG</dt>
          <dd className="m-0">{issue.wcag.length ? issue.wcag.map(formatCriterion).join(", ") : "Not mapped"}</dd>
        </div>
        <div>
          <dt className="font-semibold">Source</dt>
          <dd className="m-0">{issue.source === "axe" ? "axe-core" : "Custom check"}</dd>
        </div>
        <div>
          <dt className="font-semibold">Element</dt>
          <dd className="m-0">
            <code>{issue.selector}</code>
          </dd>
        </div>
      </dl>
      {issue.screenshot ? (
        <figure className="m-0">
          {/* Data-URL crops from the scanner; the image optimizer cannot fetch them. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={issue.screenshot}
            alt="Cropped screenshot of the affected element."
            className="max-w-full border-2 border-[#5c5346]"
          />
          <figcaption>Crop of the element the check flagged.</figcaption>
        </figure>
      ) : (
        <p>No screenshot crop for this element.</p>
      )}
      {issue.explanation.warning ? <p role="status">{issue.explanation.warning}</p> : null}
      <section lang="en" aria-labelledby={`${issue.id}-en`}>
        <h3 id={`${issue.id}-en`}>Explanation in English</h3>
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
      </section>
      <section lang="de" aria-labelledby={`${issue.id}-de`}>
        <h3 id={`${issue.id}-de`}>Erklärung auf Deutsch</h3>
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
      </section>
      <section aria-labelledby={`${issue.id}-solution`}>
        <h3 id={`${issue.id}-solution`}>Proposed solution</h3>
        <p>{viewed.summary}</p>
        {viewed.warning ? <p role="status">{viewed.warning}</p> : null}
        <p data-testid="fix-label">
          <span className="mr-2 inline-block border-2 border-[#1a1a1a] bg-[#f4d35e] px-2 py-0.5 font-bold text-[#1a1a1a]">
            {fixLabel(viewed, issue).label}
          </span>
          {fixLabel(viewed, issue).detail}
        </p>
        <DiffView diff={viewed.diff} label={`Code diff for ${issue.help}`} />
        <div className="mt-3 flex flex-wrap gap-3">
          <Button
            type="button"
            aria-pressed={approved}
            aria-label={approved ? `Approved: ${issue.help}` : `Approve: ${issue.help}`}
            disabled={pending !== null}
            onClick={() => approve(viewed.id)}
          >
            {approved ? "Approved" : "Approve"}
          </Button>
          {issue.approvedVersionId ? (
            <Button type="button" variant="outline" disabled={pending !== null} onClick={() => approve(null)}>
              Remove approval
            </Button>
          ) : null}
        </div>
        <p>{approved ? "This version will go into the pull request." : "This version is not approved."}</p>
      </section>
      <section aria-labelledby={`${issue.id}-history`}>
        <h3 id={`${issue.id}-history`}>Version history</h3>
        <ol className="m-0 grid list-decimal gap-2 pl-5">
          {issue.versions.map((version, index) => (
            <li key={version.id}>
              <button
                type="button"
                className="inline-flex min-h-11 items-center underline"
                aria-current={version.id === viewed.id ? "true" : undefined}
                onClick={() => setViewId(version.id)}
              >
                {version.source === "proposed" ? "Proposed solution" : `Revision ${index}`} ({fixLabel(version, issue).label})
                {issue.approvedVersionId === version.id ? " (approved)" : ""}
              </button>
              {version.notes ? <span> Notes: {version.notes}</span> : null}
            </li>
          ))}
        </ol>
      </section>
      <form onSubmit={run} className="grid gap-2">
        <Label htmlFor={notesId}>Add your own solution or notes</Label>
        <Textarea
          id={notesId}
          name="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
          aria-invalid={error ? true : undefined}
        />
        <p id={hintId} className="m-0">
          Run sends this note with the issue and the fix you are looking at. You can approve the new diff or edit again.
        </p>
        {error ? (
          <p id={errorId} role="alert" className="m-0 font-semibold text-[#5c1212]">
            {error}
          </p>
        ) : null}
        <Button
          type="submit"
          aria-label={
            pending === "run"
              ? `Running a revised fix for ${issue.help}`
              : `Run a revised fix for ${issue.help}`
          }
          disabled={pending !== null}
          aria-busy={pending === "run"}
        >
          {pending === "run" ? "Running" : "Run"}
        </Button>
      </form>
      <p aria-live="polite" className="m-0">
        {status}
      </p>
    </article>
  );
}
