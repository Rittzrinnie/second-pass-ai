import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DiffView } from "@/components/diff-view";
import { DISCLAIMER_EN } from "@/lib/disclaimer";
import { auth } from "@/auth";
import { canViewScan, getScan } from "@/lib/persist";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Simulated pull request" };

export default async function PullRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!(await canViewScan(session?.user?.id ?? null, id))) notFound();
  const scan = await getScan(id);
  if (!scan) notFound();
  if (!scan.pr) {
    return (
      <main>
        <h1>Pull request</h1>
        <p>No pull request has been opened for this scan. Approve at least one fix, then open the pull request from the scan page.</p>
        <p>
          <Link href={`/scans/${scan.id}`}>Back to the scan</Link>
        </p>
      </main>
    );
  }
  const pr = scan.pr;
  return (
    <main>
      <h1>{pr.title}</h1>
      <p>{pr.note}</p>
      <p>
        Branch <code>{pr.branch}</code> into <code>{pr.base}</code>. {pr.mode === "github" ? "This pull request exists on GitHub." : "This pull request is simulated. Nothing was pushed."}
      </p>
      {pr.url ? (
        <p>
          <a href={pr.url}>Open the GitHub pull request</a>
        </p>
      ) : null}
      <p lang="en">{DISCLAIMER_EN}</p>
      <pre className="whitespace-pre-wrap border-2 border-[#5c5346] bg-white p-3">{pr.body}</pre>
      {pr.previewHtml ? (
        <p>
          <Link href={`/scans/${scan.id}/pr/preview`}>Preview the patched shop</Link>
        </p>
      ) : null}
      {pr.files.length === 0 ? <p>No file diff was produced.</p> : null}
      {pr.files.map((file) => (
        <section key={file.path} aria-labelledby={`file-${file.path}`}>
          <h2 id={`file-${file.path}`}>
            <code>{file.path}</code>
          </h2>
          <DiffView diff={file.diff} label={`Diff for ${file.path}`} />
        </section>
      ))}
      <p>
        <Link href={`/scans/${scan.id}`}>Back to the scan</Link>
      </p>
    </main>
  );
}
