import Link from "next/link";
import type { scans } from "@/db/schema";

type ScanRow = typeof scans.$inferSelect;

const when = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Berlin",
});

/**
 * Scan history from the real scan table. Only columns the backend stores are shown:
 * retention, token usage and download counts are not recorded yet, so they are not displayed.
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
            <th scope="col">Type</th>
            <th scope="col">Status</th>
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
              <td>{row.kind === "site" ? "Connected site" : "One page"}</td>
              <td>
                {row.status === "complete" ? <span className="pill okp">Complete</span> : <span className="pill badp">Failed</span>}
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
