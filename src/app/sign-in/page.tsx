import type { Metadata } from "next";
import { signIn } from "@/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  const github = Boolean(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET);
  const email = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  return (
    <main>
      <h1>Sign in</h1>
      <p>Sites, scans, and API tokens belong to your workspace. Teammates join by email invite.</p>
      {github ? (
        <form
          action={async () => {
            "use server";
            await signIn("github", { redirectTo: "/sites" });
          }}
        >
          <Button type="submit">Continue with GitHub</Button>
        </form>
      ) : (
        <p>GitHub sign-in needs AUTH_GITHUB_ID and AUTH_GITHUB_SECRET.</p>
      )}
      {email ? (
        <form
          className="mt-6 grid gap-2"
          action={async (formData) => {
            "use server";
            await signIn("resend", { email: formData.get("email"), redirectTo: "/sites" });
          }}
        >
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" />
          <Button type="submit">Email me a sign-in link</Button>
        </form>
      ) : (
        <p>Email magic links need RESEND_API_KEY and EMAIL_FROM.</p>
      )}
    </main>
  );
}
