import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductDisclaimer } from "@/components/product-disclaimer";
import { ScanFilters } from "@/components/scan-filters";
import { getScan } from "@/lib/persist";
import { authorizeScanPage } from "@/lib/scan-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Scan results" };

export default async function ScanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await authorizeScanPage(id))) notFound();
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
      <ProductDisclaimer />
      <p>
        Suggested fixes are labelled <strong>Template suggestion</strong>: prepared from saved patterns, not from your
        source code. Pull requests from anonymous or unconnected scans are labelled <strong>Simulated</strong>.
      </p>
      <p>
        <Link href={`/scans/${scan.id}/report`}>Open the one-page report</Link>
      </p>
      {scan.issues.length === 0 ? (
        <p>No issues were recorded. This does not mean the page is accessible: automated checks find only some barriers, and many criteria need manual review.</p>
      ) : (
        <ScanFilters scan={scan} />
      )}
    </main>
  );
}
