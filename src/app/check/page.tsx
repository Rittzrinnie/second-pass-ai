import type { Metadata } from "next";
import { auth } from "@/auth";
import { ScanForm } from "@/components/scan-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Website Check" };

export default async function CheckPage() {
  const session = await auth();
  return (
    <main style={{ maxWidth: 720 }}>
      <h1 className="page-title">Which page?</h1>
      <p className="sub">
        Second Pass opens the page in a browser and runs axe-core plus its own checks. Automated checks find only some barriers, and many criteria
        need manual review.
      </p>
      <ScanForm grok={Boolean(process.env.XAI_API_KEY)} signedIn={Boolean(session?.user)} />
    </main>
  );
}
