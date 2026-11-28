import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";
import { HistoryTable } from "@/components/history-table";
import { listWorkspaceScans } from "@/lib/persist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const session = await auth();
  const rows = session?.workspaceId ? await listWorkspaceScans(session.workspaceId) : [];
  return (
    <main>
      <h1 className="page-title">Reports</h1>
      <p className="sub">Every scan in your workspace, newest first. Each report is generated fresh when you download it.</p>
      {!session?.user ? (
        <div className="empty">
          <h2>Sign in to see your history</h2>
          <p>
            Scans are listed for signed-in workspaces only. A scan you ran without signing in stays available from its own link, in the browser
            you used.
          </p>
          <div className="row">
            <Link className="btn primary" href="/sign-in">
              Sign in
            </Link>
            <Link className="btn secondary" href="/check">
              Start evaluation
            </Link>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <div className="empty">
          <h2>No reports yet</h2>
          <p>Run a Website Check and its report appears here.</p>
          <Link className="btn primary" href="/check">
            Start evaluation
          </Link>
        </div>
      ) : (
        <HistoryTable rows={rows} caption="Previous scans. Retention period, token usage and download counts are not recorded yet." />
      )}
    </main>
  );
}
