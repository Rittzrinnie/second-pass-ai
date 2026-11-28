"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ConnectForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    const response = await fetch("/api/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        url: form.get("url"),
        schedule: form.get("schedule"),
        pageLimit: Number(form.get("pageLimit") || 10),
        dismissCookieBanner: form.get("cookies") === "on",
        githubRepo: form.get("repo"),
      }),
    });
    const data = (await response.json()) as { id?: string; error?: string };
    setPending(false);
    if (!response.ok || !data.id) {
      setError(data.error || "Could not add the site.");
      return;
    }
    router.push(`/sites/${data.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <div className="grid gap-1">
        <Label htmlFor="site-name">Name</Label>
        <Input id="site-name" name="name" required />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="site-url">Canonical URL</Label>
        <Input id="site-url" name="url" type="url" required placeholder="https://example.com" />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="schedule">Schedule</Label>
        <select id="schedule" name="schedule" className="h-11 border-2 border-[#3f3a34] bg-white px-2" defaultValue="weekly">
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="on_deploy">On deploy</option>
        </select>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="page-limit">Page limit</Label>
        <Input id="page-limit" name="pageLimit" type="number" min={1} max={50} defaultValue={10} />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="repo">GitHub repository</Label>
        <Input id="repo" name="repo" placeholder="owner/name" />
      </div>
      <label className="flex min-h-11 items-center gap-2" htmlFor="cookies">
        <input id="cookies" name="cookies" type="checkbox" />
        Dismiss a cookie banner before scanning
      </label>
      {error ? <p role="alert" className="m-0 font-semibold text-[#5c1212]">{error}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving" : "Add site"}</Button>
    </form>
  );
}
