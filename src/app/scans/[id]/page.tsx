import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IssueBoard } from "@/components/issue-board";
import { ProductDisclaimer } from "@/components/product-disclaimer";
import { getScan } from "@/lib/persist";
import { authorizeScanPage } from "@/lib/scan-auth";
import { ExpiredScan } from "@/components/expired-scan";
import { daysLeft, isExpired } from "@/lib/retention";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Scan results" };

const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });

export default async function ScanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await authorizeScanPage(id))) notFound();
  const scan = await getScan(id);
  if (!scan) notFound();
  if (scan && isExpired(scan.expiresAt)) return <ExpiredScan />;
  const counts = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const issue of scan.issues) counts[issue.severity] += 1;
  const pages = new Set(scan.issues.map((issue) => issue.pageUrl || scan.url)).size || 1;
  return (
    <main className="wide">
      <p className="meta" style={{ marginBottom: 4 }}>
        <Link href="/check">Website Check</Link> <span aria-hidden="true">›</span> Results
      </p>
      <h1 className="page-title">Scan results</h1>
      <p className="sub" style={{ marginBottom: 16 }}>
        <a href={scan.url}>{scan.url}</a> · {when.format(new Date(scan.createdAt))} Berlin time
      </p>
      <div className="sumbar">
        <span>
          <span className="count">{scan.issues.length}</span> {scan.issues.length === 1 ? "finding" : "findings"}
        </span>
        <span>
          {counts.critical} critical, {counts.serious} serious, {counts.moderate} moderate, {counts.minor} minor
        </span>
        <span>
          {pages} {pages === 1 ? "page" : "pages"} scanned
        </span>
        {scan.expiresAt ? (
          <span>
            Kept until {when.format(new Date(scan.expiresAt))} ({daysLeft(scan.expiresAt)} days)
          </span>
        ) : null}
        <span className="row" style={{ marginLeft: "auto" }}>
          <Link className="btn secondary sm" href={`/scans/${scan.id}/report`}>
            One-page report
          </Link>
          <a className="btn secondary sm" href={`/api/scans/${scan.id}/pdf`}>
            Export PDF
          </a>
        </span>
      </div>
      <ProductDisclaimer />
      <div className="ban info">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="M10 2a8 8 0 1 0 0 16a8 8 0 0 0 0-16zm-1 4h2v2H9zm0 4h2v5H9z" fill="currentColor" />
        </svg>
        <p>
          Suggested fixes are labelled <strong>Template suggestion</strong>: prepared from saved patterns, not from your source code. Pull requests
          from anonymous or unconnected scans are labelled <strong>Simulated</strong>.
        </p>
      </div>
      {scan.issues.length === 0 ? (
        <div className="empty">
          <h2>No issues detected by the checks that ran</h2>
          <p>
            This does not mean the page is accessible: automated checks find only some barriers, and many criteria need manual review.
          </p>
        </div>
      ) : (
        <IssueBoard scan={scan} />
      )}
    </main>
  );
}
