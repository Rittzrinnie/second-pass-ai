import Link from "next/link";
import { auth } from "@/auth";
import { ScanForm } from "@/components/scan-form";
import { DISCLAIMER_EN } from "@/lib/disclaimer";
import { listSites, listWorkspaceScans, getScan } from "@/lib/persist";
import { screeningScore } from "@/lib/score";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();
  const sites = session?.workspaceId ? await listSites(session.workspaceId) : [];
  const scans = session?.workspaceId ? await listWorkspaceScans(session.workspaceId) : [];
  const latest = scans[0] ? await getScan(scans[0].id) : null;
  return (
    <main>
      <h1>Second Pass</h1>
      <p>Screen a page, crawl a site, or check code before it ships. {DISCLAIMER_EN}</p>
      {session?.user ? (
        <section aria-labelledby="dash-heading">
          <h2 id="dash-heading">Workspace</h2>
          <p>
            {sites.length} sites. {latest ? `Latest screening score ${screeningScore(latest.issues)}.` : "No scans yet."}
          </p>
          <p>
            <Link href="/sites">Sites</Link>
            {" · "}
            <Link href="/code">Code check</Link>
            {" · "}
            <Link href="/settings">Settings</Link>
          </p>
        </section>
      ) : (
        <p>
          <Link href="/sign-in">Sign in</Link> to keep sites private to your workspace. A one-off public scan is rate limited.
        </p>
      )}
      <h2>Scan a URL</h2>
      <ScanForm grok={Boolean(process.env.XAI_API_KEY)} />
    </main>
  );
}
