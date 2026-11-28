import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { SiteActions } from "@/components/site-form";
import { getScan, listWorkspaceScans, userCanAccessSite } from "@/lib/persist";
import { screeningScore } from "@/lib/score";
import { diffIssues } from "@/lib/sites/scan-diff";
import { dnsValue, metaTag } from "@/lib/verify-site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Site" };

export default async function SitePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const { id } = await params;
  const site = await userCanAccessSite(session.user.id, id);
  if (!site) notFound();
  const scans = (await listWorkspaceScans(site.workspaceId)).filter((scan) => scan.siteId === site.id);
  const latest = scans[0] ? await getScan(scans[0].id) : null;
  const previous = scans[1] ? await getScan(scans[1].id) : null;
  const diff = latest ? diffIssues(previous?.issues ?? null, latest.issues) : null;
  const score = latest ? screeningScore(latest.issues) : null;
  return (
    <main>
      <h1>{site.name}</h1>
      <p>
        <a href={site.url}>{site.url}</a>
      </p>
      <p>
        {site.verifiedAt ? `Verified ${site.verifiedAt}.` : "Not verified. Scheduled scans stay off until ownership is confirmed."} Schedule: {site.schedule}. Page limit: {site.pageLimit}.
      </p>
      {score !== null ? <p>Latest screening score: {score}. This score is not a conformance result.</p> : <p>No scans yet.</p>}
      <h2>Verify ownership</h2>
      <p>Add this meta tag to the site homepage, or publish this DNS TXT record on the host, then check.</p>
      <pre className="overflow-auto border-2 border-[#3f3a34] bg-white p-3">{metaTag(site.verificationToken)}</pre>
      <pre className="overflow-auto border-2 border-[#3f3a34] bg-white p-3">{dnsValue(site.verificationToken)}</pre>
      <SiteActions id={site.id} />
      <h2>Latest comparison</h2>
      {!diff || !latest ? <p>No scans yet.</p> : diff.firstScan ? <p>First scan. {latest.issues.length} issues.</p> : (
        <ul>
          <li>{diff.added.length} new</li>
          <li>{diff.fixed.length} fixed</li>
          <li>{diff.returning.length} returning</li>
        </ul>
      )}
      <h2>History</h2>
      <ol>
        {scans.map((scan) => (
          <li key={scan.id}>
            <Link href={`/scans/${scan.id}`}>{scan.createdAt.toISOString()}</Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
