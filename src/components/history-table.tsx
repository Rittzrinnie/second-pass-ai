import Link from "next/link";
import type { scans } from "@/db/schema";
import { daysLeft } from "@/lib/retention";

type ScanRow = typeof scans.$inferSelect;

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" });
const SCOPE: Record<string, string> = { page: "This page", site: "Entire site", selected: "Selected pages" };

const when = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Berlin",
});

/**
 * Scan history from the real scan table: scope, AI tokens used, report downloads and the
 * retention date are stored per scan (migration 0002).
 */
export function HistoryTable({ rows, caption }: { rows: ScanRow[]; caption: string }) {
  return (
    <div className="tw" role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Date (Berlin time)</th>
            <th scope="col">Address</th>
            <th scope="col">Scope</th>
            <th scope="col">Status</th>
            <th scope="col" className="num">Tokens used</th>
            <th scope="col" className="num">Downloads</th>
            <th scope="col">Kept until</th>
            <th scope="col">Report</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{when.format(row.createdAt)}</td>
              <td className="wrapc">
                <Link href={`/scans/${row.id}`}>{row.url}</Link>
              </td>
              <td>{SCOPE[row.scope] ?? row.scope}</td>
              <td>
                {row.status === "complete" ? <span className="pill okp">Complete</span> : <span className="pill badp">Failed</span>}
              </td>
              <td className="num">{row.tokensUsed}</td>
              <td className="num">{row.reportDownloads}</td>
              <td>
                {row.expiresAt ? (
                  <>
                    {day.format(row.expiresAt)} <span className="hint">({daysLeft(row.expiresAt)} days)</span>
                  </>
                ) : (
                  "Not set"
                )}
              </td>
              <td>
                <span className="row" style={{ gap: 12 }}>
                  <a href={`/api/scans/${row.id}/pdf`} aria-label={`Download PDF report for ${row.url}`}>
                    PDF
                  </a>
                  <a href={`/api/scans/${row.id}/report`} aria-label={`Download HTML report for ${row.url}`}>
                    HTML
                  </a>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
