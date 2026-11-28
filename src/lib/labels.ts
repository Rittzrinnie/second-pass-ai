import type { FixVersion, Issue, PullRequestRecord } from "@/lib/types";

/**
 * Honest labels for what Second Pass produces. Nothing here is genuine automated remediation
 * unless a real pull request was opened on GitHub, and even that needs human review.
 */

export type FixLabel = { kind: "template" | "ai-draft"; label: string; detail: string };
export type PrLabel = { kind: "simulated" | "github"; label: string; detail: string };

export const TEMPLATE_LABEL = "Template suggestion";
export const AI_DRAFT_LABEL = "AI draft suggestion";
export const SIMULATED_LABEL = "Simulated";

export function fixLabel(version: Pick<FixVersion, "origin">, issue?: Pick<Issue, "needsReview">): FixLabel {
  const review = issue?.needsReview ? " It needs human review before use." : " Review it before use.";
  if (version.origin === "grok") {
    return { kind: "ai-draft", label: AI_DRAFT_LABEL, detail: `Drafted by an AI model from your notes. Not verified.${review}` };
  }
  return {
    kind: "template",
    label: TEMPLATE_LABEL,
    detail: `Prepared from a saved pattern for this kind of issue, not from your source code.${review}`,
  };
}

export function prLabel(pr: Pick<PullRequestRecord, "mode">): PrLabel {
  if (pr.mode === "github") {
    return {
      kind: "github",
      label: "Pull request on GitHub",
      detail: "A real pull request was opened. Nothing was merged. Review and test it before merging.",
    };
  }
  return {
    kind: "simulated",
    label: SIMULATED_LABEL,
    detail: "Simulated pull request. Nothing was pushed, and the live site was not changed.",
  };
}

/** Adds the labels to API payloads so clients cannot show a suggestion as a finished fix. */
export function labelIssue<T extends Issue>(issue: T) {
  return {
    ...issue,
    versions: issue.versions.map((version) => ({ ...version, fixLabel: fixLabel(version, issue) })),
  };
}

export function labelPullRequest<T extends PullRequestRecord>(pr: T) {
  return { ...pr, label: prLabel(pr) };
}
