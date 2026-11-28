import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ConnectForm } from "@/components/connect-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Connect a site" };

export default async function NewSitePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const install = process.env.GITHUB_APP_SLUG
    ? `https://github.com/apps/${process.env.GITHUB_APP_SLUG}/installations/new`
    : null;
  return (
    <main>
      <h1>Connect a site</h1>
      <p>Add the canonical URL. Verify it with a meta tag or DNS TXT record before scheduled scans. Connecting a GitHub repository lets approved fixes open a pull request.</p>
      {install ? (
        <p>
          <a href={install}>Install the GitHub App</a>
        </p>
      ) : (
        <p>Set GITHUB_APP_SLUG to show the GitHub App install link.</p>
      )}
      <ConnectForm />
    </main>
  );
}
