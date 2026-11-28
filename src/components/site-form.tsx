"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SiteForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [schedule, setSchedule] = useState("weekly");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, url, schedule }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not add the site.");
        return;
      }
      setName("");
      setUrl("");
      router.refresh();
    } catch {
      setError("Could not add the site.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <div className="grid gap-2">
        <Label htmlFor="site-name">Site name</Label>
        <Input id="site-name" required value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="site-url">Page URL</Label>
        <Input
          id="site-url"
          required
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          aria-describedby="site-url-hint"
        />
        <p id="site-url-hint" className="m-0">
          A full URL or a path such as /demo/lindenmarkt.
        </p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="site-schedule">Scan schedule</Label>
        <select
          id="site-schedule"
          className="h-11 border-2 border-[#3f3a34] bg-white px-2 text-base"
          value={schedule}
          onChange={(event) => setSchedule(event.target.value)}
        >
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="on_deploy">On deploy</option>
        </select>
      </div>
      {error ? (
        <p role="alert" className="m-0 font-semibold text-[#5c1212]">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Adding" : "Add site"}
      </Button>
    </form>
  );
}

export function SiteActions({ id }: { id: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function verify() {
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/sites/${id}/verify`, { method: "POST" });
      const data = (await response.json()) as { verified?: boolean; error?: string };
      if (!response.ok) {
        setError(data.error || "Verification failed.");
        return;
      }
      setError(data.verified ? "" : "The token was not found in the page or DNS yet.");
      router.refresh();
    } catch {
      setError("Verification failed.");
    } finally {
      setPending(false);
    }
  }

  async function scan() {
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/sites/${id}/scan`, { method: "POST" });
      const data = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !data.id) {
        setError(data.error || "The scan failed.");
        return;
      }
      router.push(`/scans/${data.id}`);
    } catch {
      setError("The scan failed.");
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/sites/${id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not remove the site.");
        return;
      }
      router.push("/sites");
      router.refresh();
    } catch {
      setError("Could not remove the site.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-3">
      <Button type="button" onClick={verify} disabled={pending}>
        Check verification
      </Button>
      <Button type="button" onClick={scan} disabled={pending}>
        {pending ? "Working" : "Scan now"}
      </Button>
      {confirming ? (
        <>
          <Button type="button" variant="outline" onClick={remove}>
            Remove site
          </Button>
          <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </>
      ) : (
        <Button type="button" variant="outline" onClick={() => setConfirming(true)}>
          Remove site
        </Button>
      )}
      {error ? (
        <p role="alert" className="m-0 w-full font-semibold text-[#5c1212]">
          {error}
        </p>
      ) : null}
      <p aria-live="polite" className="sr-only">
        {pending ? "Working." : ""}
      </p>
    </div>
  );
}
