import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";
import { HistoryTable } from "@/components/history-table";
import { listSites, listWorkspaceScans } from "@/lib/persist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const session = await auth();
  const workspaceId = session?.user ? session.workspaceId : "";
  const signedIn = Boolean(workspaceId);
  const sites = workspaceId ? await listSites(workspaceId) : [];
  const scans = workspaceId ? await listWorkspaceScans(workspaceId) : [];
  return (
    <main>
      <h1 className="page-title">Overview</h1>
      <p className="sub">Start a check, or pick up where you left off.</p>
      <div className="row" style={{ marginBottom: 32 }}>
        <Link className="btn primary" href="/check">
          Website Check
        </Link>
        <Link className="btn secondary" href="/code">
          Code Check
        </Link>
        <span className="btn secondary" aria-disabled="true">
          Design Check <span className="pill plan">Planned</span>
        </span>
      </div>
      {!signedIn ? (
        <div className="empty">
          <h2>Welcome to your workspace</h2>
          <p>Sign in to keep scans, connected sites and API tokens in one workspace. You can run a one-page Website Check without an account.</p>
          <div className="row">
            <Link className="btn primary" href="/sign-in">
              Sign in
            </Link>
            <Link className="btn secondary" href="/check">
              Check a page now
            </Link>
          </div>
        </div>
      ) : (
        <>
          <section aria-labelledby="sites-h" className="card">
            <h2 id="sites-h">Connected sites</h2>
            <p>
              {sites.length === 0
                ? "No sites connected yet. Connect and verify a site to crawl several pages and scan on a schedule."
                : `${sites.length} ${sites.length === 1 ? "site" : "sites"}, ${sites.filter((site) => site.verifiedAt).length} verified.`}{" "}
              <Link href={sites.length ? "/sites" : "/sites/new"}>{sites.length ? "Manage sites" : "Connect a site"}</Link>
            </p>
          </section>
          <h2 style={{ fontSize: 20, lineHeight: "28px", margin: "24px 0 12px" }}>Recent evaluations</h2>
          {scans.length === 0 ? (
            <p>No scans yet.</p>
          ) : (
            <HistoryTable rows={scans.slice(0, 5)} caption="Your five most recent scans." />
          )}
          {scans.length > 5 ? (
            <p>
              <Link href="/reports">All reports</Link>
            </p>
          ) : null}
        </>
      )}
    </main>
  );
}
