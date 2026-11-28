import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listSites, listWorkspaceScans } from "@/lib/persist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sites" };

export default async function SitesPage() {
  const session = await auth();
  if (!session?.workspaceId) redirect("/sign-in");
  const sites = await listSites(session.workspaceId);
  const scans = await listWorkspaceScans(session.workspaceId);
  return (
    <main>
      <h1>Sites</h1>
      <p>Scheduled scans run only after ownership is verified. Unverified URLs can still be screened once from the scan page.</p>
      <p>
        <Link href="/sites/new">Connect a site</Link>
      </p>
      {sites.length === 0 ? (
        <p>No sites yet.</p>
      ) : (
        <ul>
          {sites.map((site) => {
            const latest = scans.find((scan) => scan.siteId === site.id);
            return (
              <li key={site.id}>
                <Link href={`/sites/${site.id}`}>{site.name}</Link>
                {" · "}
                {site.verifiedAt ? "Verified" : "Not verified"}
                {" · "}
                {site.schedule}
                {latest ? ` · last scan ${latest.createdAt.toISOString()}` : ""}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

