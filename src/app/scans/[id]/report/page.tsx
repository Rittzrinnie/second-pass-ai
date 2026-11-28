import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { DISCLAIMER_DE, DISCLAIMER_EN } from "@/lib/disclaimer";
import { auth } from "@/auth";
import { canViewScan, getScan } from "@/lib/persist";
import { formatCriterion } from "@/lib/wcag";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Screening report" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!(await canViewScan(session?.user?.id ?? null, id))) notFound();
  const scan = await getScan(id);
  if (!scan) notFound();
  const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const issue of scan.issues) counts[issue.severity] += 1;
  const shown = scan.issues.slice(0, 12);
  return (
    <main>
      <h1>Screening report</h1>
      <p>
        {scan.url} · {new Date(scan.createdAt).toLocaleString("en-GB", { timeZone: "UTC" })} UTC
      </p>
      <section className="border-2 border-[#1a1a1a] p-3" aria-labelledby="not-heading">
        <h2 id="not-heading">What this report is not</h2>
        <p lang="en">{DISCLAIMER_EN}</p>
        <p lang="de">{DISCLAIMER_DE}</p>
      </section>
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
      <table className="mt-4 w-full border-collapse">
        <caption className="sr-only">Issues found by the automated screening</caption>
        <thead>
          <tr>
            <th className="border border-[#5c5346] bg-[#efeae2] p-2 text-left">Severity</th>
            <th className="border border-[#5c5346] bg-[#efeae2] p-2 text-left">WCAG</th>
            <th className="border border-[#5c5346] bg-[#efeae2] p-2 text-left">Element</th>
            <th className="border border-[#5c5346] bg-[#efeae2] p-2 text-left">What is wrong</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td className="border border-[#5c5346] p-2" colSpan={4}>
                No issues recorded.
              </td>
            </tr>
          ) : (
            shown.map((issue) => (
              <tr key={issue.id}>
                <td className="border border-[#5c5346] p-2">{issue.severity}</td>
                <td className="border border-[#5c5346] p-2">
                  {issue.wcag.map(formatCriterion).join("; ") || issue.ruleId}
                </td>
                <td className="border border-[#5c5346] p-2">
                  <code>{issue.selector}</code>
                </td>
                <td className="border border-[#5c5346] p-2">{issue.explanation.en.what}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      {scan.issues.length > 12 ? <p>{scan.issues.length - 12} more issues are on the full scan page.</p> : null}
      <p>
        <Link href={`/scans/${scan.id}`}>Back to the full scan</Link>
      </p>
    </main>
  );
}
