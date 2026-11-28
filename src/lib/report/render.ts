import { DISCLAIMER_DE, DISCLAIMER_EN, DISCLAIMER_HEADING } from "@/lib/disclaimer";
import { fixLabel, prLabel } from "@/lib/labels";
import type { Scan } from "@/lib/types";
import { formatCriterion } from "@/lib/wcag";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function reportHtml(scan: Scan): string {
  const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const issue of scan.issues) counts[issue.severity] += 1;
  const rows = scan.issues
    .slice(0, 12)
    .map((issue) => {
      const criteria = issue.wcag.map(formatCriterion).join("; ") || issue.ruleId;
      const what = issue.explanation?.en.what ?? issue.help;
      const version =
        issue.versions.find((item) => item.id === issue.approvedVersionId) ?? issue.versions[issue.versions.length - 1];
      const fix = version ? fixLabel(version, issue).label : "None";
      const state = issue.approvedVersionId ? " (approved)" : "";
      return `<tr>
        <td>${escapeHtml(issue.severity)}</td>
        <td>${escapeHtml(criteria)}</td>
        <td>${escapeHtml(issue.selector)}</td>
        <td>${escapeHtml(what)}</td>
        <td>${escapeHtml(fix + state)}</td>
      </tr>`;
    })
    .join("");
  const extra =
    scan.issues.length > 12
      ? `<p>${scan.issues.length - 12} more issues are on the full scan page.</p>`
      : "";
  const prInfo = scan.pr ? prLabel(scan.pr) : null;
  const pr = prInfo
    ? `<p><strong>Pull request: ${escapeHtml(prInfo.label)}</strong>. ${escapeHtml(prInfo.detail)}</p>`
    : "";
  const when = new Date(scan.createdAt).toLocaleString("en-GB", {
    timeZone: "UTC",
    dateStyle: "medium",
    timeStyle: "short",
  });
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Second Pass screening report</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body { font-family: "Segoe UI", system-ui, sans-serif; color: #1a1a1a; font-size: 11px; line-height: 1.4; margin: 0; }
    h1 { font-size: 18px; margin: 0 0 8px; }
    h2 { font-size: 13px; margin: 12px 0 4px; }
    .disclaimer { border: 2px solid #1a1a1a; padding: 8px; margin: 8px 0 12px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #5c5346; text-align: left; vertical-align: top; padding: 4px; }
    th { background: #efeae2; }
    p { margin: 4px 0; }
  </style>
</head>
<body>
  <h1>Second Pass screening report</h1>
  <p>${escapeHtml(scan.url)} · ${escapeHtml(when)} UTC</p>
  <div class="disclaimer">
    <h2>${escapeHtml(DISCLAIMER_HEADING)}</h2>
    <p lang="en">${escapeHtml(DISCLAIMER_EN)}</p>
    <p lang="de">${escapeHtml(DISCLAIMER_DE)}</p>
  </div>
  <p>${counts.critical} critical, ${counts.serious} serious, ${counts.moderate} moderate, ${counts.minor} minor. Total ${scan.issues.length}.</p>
  <table>
    <thead>
      <tr><th>Severity</th><th>WCAG</th><th>Element</th><th>What is wrong</th><th>Suggested fix</th></tr>
    </thead>
    <tbody>${rows || `<tr><td colspan="5">No issues recorded.</td></tr>`}</tbody>
  </table>
  ${extra}
  <h2>About the suggested fixes</h2>
  <p><strong>Template suggestion</strong>: prepared from a saved pattern for this kind of issue, not from your source code. Review and test every suggestion before use. Second Pass does not fix your site automatically.</p>
  ${pr}
  <p>Automated checks, including axe-core and the custom checks in this tool, cover only part of WCAG 2.1 AA / EN 301 549. Many criteria need manual review with a keyboard, a screen reader and zoom.</p>
</body>
</html>`;
}
