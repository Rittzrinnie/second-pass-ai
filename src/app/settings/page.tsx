import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db";
import { apiTokens, invites, workspaces } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashToken } from "@/lib/rate-limit";
import { shortId } from "@/lib/ids";
import { roleAllows } from "@/lib/access";
import { memberRole } from "@/lib/scan-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const session = await auth();
  if (!session?.workspaceId || !session.user?.id) redirect("/sign-in");
  const role = await memberRole(session.user.id, session.workspaceId);
  if (!roleAllows(role, "read")) redirect("/sign-in");
  const isOwner = roleAllows(role, "manage");
  const workspace = await db.select().from(workspaces).where(eq(workspaces.id, session.workspaceId)).limit(1);
  const tokens = await db.select().from(apiTokens).where(eq(apiTokens.workspaceId, session.workspaceId));
  return (
    <main>
      <h1>Settings</h1>
      <p>
        Workspace: {workspace[0]?.name}. Your role: {role}.
        {isOwner ? null : " Only the workspace owner can invite people and create API tokens."}
      </p>
      <h2>Invite a teammate</h2>
      <form
        className="grid gap-2"
        action={async (formData) => {
          "use server";
          const current = await auth();
          if (!current?.workspaceId || !current.user?.id) return;
          if (!roleAllows(await memberRole(current.user.id, current.workspaceId), "manage")) return;
          const email = String(formData.get("email") || "").trim().toLowerCase();
          if (!email) return;
          await db.insert(invites).values({
            id: shortId("inv"),
            workspaceId: current.workspaceId,
            email,
            role: "member",
            createdAt: new Date(),
          });
        }}
      >
        <Label htmlFor="invite-email">Email</Label>
        <Input id="invite-email" name="email" type="email" required />
        <Button type="submit">Invite</Button>
      </form>
      <h2>API token</h2>
      <p>Use the token with <code>npx secondpass check file.jsx --api https://your-host --token sp_…</code> or <code>POST /api/v1/code-check</code>.</p>
      <form
        action={async (formData) => {
          "use server";
          const current = await auth();
          if (!current?.workspaceId || !current.user?.id) return;
          if (!roleAllows(await memberRole(current.user.id, current.workspaceId), "manage")) return;
          const token = `sp_${crypto.randomUUID().replace(/-/g, "")}`;
          await db.insert(apiTokens).values({
            id: shortId("tok"),
            workspaceId: current.workspaceId,
            name: String(formData.get("name") || "CI"),
            tokenHash: hashToken(token),
            createdAt: new Date(),
          });
          redirect(`/settings?token=${encodeURIComponent(token)}`);
        }}
      >
        <Label htmlFor="token-name">Token name</Label>
        <Input id="token-name" name="name" defaultValue="CI" />
        <Button type="submit">Create token</Button>
      </form>
      {params.token ? (
        <p>
          Copy this token now. It will not be shown again: <code>{params.token}</code>
        </p>
      ) : null}
      <p>{tokens.length} token{tokens.length === 1 ? "" : "s"} stored.</p>
      <h2>Notifications</h2>
      <p>Scheduled scans email {workspace[0]?.notifyEmail || "nobody"} when new issues appear, if Resend is configured.</p>
    </main>
  );
}
