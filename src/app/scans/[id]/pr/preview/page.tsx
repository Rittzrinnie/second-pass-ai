import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShopFrame } from "@/components/shop-frame";
import { auth } from "@/auth";
import { canViewScan, getScan } from "@/lib/persist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Patch preview" };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!(await canViewScan(session?.user?.id ?? null, id))) notFound();
  const scan = await getScan(id);
  if (!scan?.pr?.previewHtml || !scan.pr.previewCss) notFound();
  return (
    <>
      <p className="no-print">
        <Link href={`/scans/${scan.id}/pr`}>Back to the pull request</Link>
      </p>
      <ShopFrame variant="preview" preview={{ html: scan.pr.previewHtml, css: scan.pr.previewCss }} />
    </>
  );
}
