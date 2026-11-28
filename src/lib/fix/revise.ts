import { shortId } from "@/lib/ids";
import { unifiedDiff } from "@/lib/text-diff";
import type { FixVersion, Issue } from "@/lib/types";
import { PATCHES } from "@/lib/fix/lindenmarkt";
import { grokJson } from "@/lib/explain/grok";

const SYSTEM = `You revise an accessibility fix using the reviewer's notes.
Return JSON only: {"summary":"","after":"","language":"html"}
"after" is the full replacement for the original broken snippet, not a partial edit.
Keep the fix accessible. If the note asks for something that would remove a visible label, keyboard access, contrast, or a text alternative, keep those and explain the compromise in summary.
Do not wrap the code in markdown fences inside the JSON string. language is html, css, or tsx.`;

function commentSafe(note: string): string {
  return note.replace(/--/g, "—").replace(/\*\//g, "").replace(/\s+/g, " ").trim().slice(0, 280);
}

export function fixtureRevision(base: FixVersion, notes: string): Pick<FixVersion, "summary" | "after" | "warning"> {
  const safe = commentSafe(notes);
  const comment = base.language === "css" ? `/* Reviewer: ${safe} */\n` : `<!-- Reviewer: ${safe} -->\n`;
  let after = base.after;
  if (/aria-label/i.test(notes) && /<input\b/.test(after) && !/aria-label=/.test(after)) {
    after = after.replace("<input ", '<input aria-label="As requested" ');
  }
  if (!after.includes(safe.slice(0, 40))) after = `${comment}${after}`;
  return {
    summary: `Revised from your notes: ${notes.trim()}`,
    after,
    warning: undefined,
  };
}

function originalBefore(issue: Issue): string {
  return issue.versions.find((version) => version.source === "proposed")?.before ?? issue.versions[0]?.before ?? "";
}

export async function createRevision(
  issue: Issue,
  notes: string,
  options?: { fetchImpl?: typeof fetch },
): Promise<FixVersion> {
  const trimmed = notes.trim();
  const base = issue.versions[issue.versions.length - 1] ?? issue.versions[0];
  const before = originalBefore(issue);
  const patch = issue.patchId ? PATCHES[issue.patchId] : null;
  const filename = patch?.file ?? "snippet.html";
  let summary = "";
  let after = "";
  let origin: FixVersion["origin"] = "fixture";
  let warning: string | undefined;

  if (process.env.XAI_API_KEY) {
    try {
      const raw = await grokJson(
        SYSTEM,
        JSON.stringify({
          rule: issue.ruleId,
          wcag: issue.wcag,
          help: issue.help,
          selector: issue.selector,
          reviewerNotes: trimmed,
          before,
          currentProposal: base.after,
          language: base.language,
        }),
        options?.fetchImpl,
      );
      const record = raw as { summary?: unknown; after?: unknown };
      if (typeof record.after !== "string" || !record.after.trim()) throw new Error("shape");
      summary = typeof record.summary === "string" && record.summary.trim() ? record.summary.trim() : `Revised from your notes: ${trimmed}`;
      after = record.after;
      origin = "grok";
    } catch {
      const fixture = fixtureRevision(base, trimmed);
      summary = fixture.summary;
      after = fixture.after;
      warning = "Grok was unavailable. Showing a saved revision that includes your notes.";
    }
  } else {
    const fixture = fixtureRevision(base, trimmed);
    summary = fixture.summary;
    after = fixture.after;
  }

  return {
    id: shortId("rev"),
    source: "revised",
    origin,
    createdAt: new Date().toISOString(),
    notes: trimmed,
    summary,
    before,
    after,
    diff: unifiedDiff(filename, before, after),
    language: base.language,
    patchId: issue.patchId,
    warning,
  };
}

export function appendRevision(issue: Issue, version: FixVersion): Issue {
  const versions = [...issue.versions, version];
  const proposed = versions.filter((item) => item.source === "proposed");
  const revised = versions.filter((item) => item.source === "revised");
  const keptRevised = revised.slice(-7);
  return {
    ...issue,
    versions: [...proposed.slice(0, 1), ...keptRevised],
  };
}
