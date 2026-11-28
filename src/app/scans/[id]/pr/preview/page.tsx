import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductDisclaimer } from "@/components/product-disclaimer";
import { ShopFrame } from "@/components/shop-frame";
import { getScan } from "@/lib/persist";
import { authorizeScanPage } from "@/lib/scan-auth";
import { ExpiredScan } from "@/components/expired-scan";
import { isExpired } from "@/lib/retention";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Patch preview" };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await authorizeScanPage(id))) notFound();
  const scan = await getScan(id);
  if (!scan?.pr?.previewHtml || !scan.pr.previewCss) notFound();
  if (scan && isExpired(scan.expiresAt)) return <ExpiredScan />;
  return (
    <>
      <p className="no-print">
        <Link href={`/scans/${scan.id}/pr`}>Back to the pull request</Link>
      </p>
      <p className="no-print" data-testid="pr-label">
        <strong>Simulated preview.</strong> This renders the approved template suggestions. The live shop and its source
        were not changed.
      </p>
      <ShopFrame variant="preview" preview={{ html: scan.pr.previewHtml, css: scan.pr.previewCss }} />
      <div className="no-print">
        <ProductDisclaimer />
      </div>
    </>
  );
}
