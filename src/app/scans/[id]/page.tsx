import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ScanFilters } from "@/components/scan-filters";
import { auth } from "@/auth";
import { canViewScan, getScan } from "@/lib/persist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Scan results" };

export default async function ScanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!(await canViewScan(session?.user?.id ?? null, id))) notFound();
  const scan = await getScan(id);
  if (!scan) notFound();
  const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const issue of scan.issues) counts[issue.severity] += 1;
  return (
    <main>
      <h1>Scan results</h1>
      <p>
        <a href={scan.url}>{scan.url}</a>
      </p>
      <p>
        {scan.issues.length} issues · {counts.critical} critical, {counts.serious} serious, {counts.moderate} moderate, {counts.minor} minor.
      </p>
      <p>
        <Link href={`/scans/${scan.id}/report`}>Open the one-page report</Link>
      </p>
      {scan.issues.length === 0 ? (
        <p>No issues were recorded. Automated checks still find only part of all barriers.</p>
      ) : (
        <ScanFilters scan={scan} />
      )}
    </main>
  );
}
