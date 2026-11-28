import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { ProductDisclaimer } from "@/components/product-disclaimer";
import { fixLabel, prLabel } from "@/lib/labels";
import { getScan } from "@/lib/persist";
import { authorizeScanPage } from "@/lib/scan-auth";
import type { Issue } from "@/lib/types";
import { formatCriterion } from "@/lib/wcag";
import { ExpiredScan } from "@/components/expired-scan";
import { isExpired } from "@/lib/retention";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Screening report" };

function fixCell(issue: Issue) {
  const version = issue.versions.find((item) => item.id === issue.approvedVersionId) ?? issue.versions.at(-1);
  if (!version) return "None";
  return `${fixLabel(version, issue).label}${issue.approvedVersionId ? " (approved)" : ""}`;
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await authorizeScanPage(id))) notFound();
  const scan = await getScan(id);
  if (!scan) notFound();
  if (scan && isExpired(scan.expiresAt)) return <ExpiredScan />;
  const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const issue of scan.issues) counts[issue.severity] += 1;
  const shown = scan.issues.slice(0, 12);
  return (
    <main>
      <h1 className="page-title">Screening report</h1>
      <p>
        {scan.url} · {new Date(scan.createdAt).toLocaleString("en-GB", { timeZone: "UTC" })} UTC
      </p>
      <ProductDisclaimer />
      <p>
        {counts.critical} critical, {counts.serious} serious, {counts.moderate} moderate, {counts.minor} minor. Total {scan.issues.length}.
      </p>
      <div className="no-print flex flex-wrap gap-3">
        <PrintButton />
        <p className="self-center">
          <a href={`/api/scans/${scan.id}/report`}>Download HTML</a>
          {" · "}
          <a href={`/api/scans/${scan.id}/pdf`}>Download PDF</a>
        </p>
      </div>
      <div className="mt-4 overflow-x-auto" role="region" aria-label="Issues found by the automated screening" tabIndex={0}>
      <table className="w-full border-collapse bg-white text-sm">
        <caption className="sr-only">Issues found by the automated screening</caption>
        <thead>
          <tr>
            <th className="border border-[var(--line)] bg-[#fafaf9] p-2 text-left font-semibold">Severity</th>
            <th className="border border-[var(--line)] bg-[#fafaf9] p-2 text-left font-semibold">WCAG</th>
            <th className="border border-[var(--line)] bg-[#fafaf9] p-2 text-left font-semibold">Element</th>
            <th className="border border-[var(--line)] bg-[#fafaf9] p-2 text-left font-semibold">What is wrong</th>
            <th className="border border-[var(--line)] bg-[#fafaf9] p-2 text-left font-semibold">Suggested fix</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td className="border border-[var(--line)] p-2 align-top" colSpan={5}>
                No issues recorded.
              </td>
            </tr>
          ) : (
            shown.map((issue) => (
              <tr key={issue.id}>
                <td className="border border-[var(--line)] p-2 align-top">{issue.severity}</td>
                <td className="border border-[var(--line)] p-2 align-top">
                  {issue.wcag.map(formatCriterion).join("; ") || issue.ruleId}
                </td>
                <td className="border border-[var(--line)] p-2 align-top">
                  <code>{issue.selector}</code>
                </td>
                <td className="border border-[var(--line)] p-2 align-top">{issue.explanation.en.what}</td>
                <td className="border border-[var(--line)] p-2 align-top">{fixCell(issue)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      </div>
      {scan.issues.length > 12 ? <p>{scan.issues.length - 12} more issues are on the full scan page.</p> : null}
      <h2>About the suggested fixes</h2>
      <p>
        <strong>Template suggestion</strong>: prepared from a saved pattern for this kind of issue, not from your source
        code. Review and test every suggestion before use. Second Pass does not fix your site automatically.
      </p>
      {scan.pr ? (
        <p data-testid="pr-label">
          <strong>Pull request: {prLabel(scan.pr).label}</strong>. {prLabel(scan.pr).detail}
        </p>
      ) : null}
      <p>
        <Link href={`/scans/${scan.id}`}>Back to the full scan</Link>
      </p>
    </main>
  );
}
