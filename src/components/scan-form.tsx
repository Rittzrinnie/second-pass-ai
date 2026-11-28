"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ScanForm({ grok }: { grok: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("/demo/lindenmarkt");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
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

  return (
    <form onSubmit={onSubmit} className="grid gap-3" noValidate={false}>
      <p>
        {grok
          ? "Explanations will be requested from Grok. If that call fails, saved explanations are used."
          : "Demo mode: explanations and revised fixes use saved text. Set XAI_API_KEY to call Grok."}
      </p>
      <div className="grid gap-2">
        <Label htmlFor="scan-url">Page URL</Label>
        <Input
          id="scan-url"
          name="url"
          type="text"
          required
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          aria-describedby={error ? "scan-url-hint scan-url-error" : "scan-url-hint"}
          aria-invalid={error ? true : undefined}
          autoComplete="url"
        />
        <p id="scan-url-hint" className="m-0">
          A full URL, or a path on this app such as /demo/lindenmarkt.
        </p>
        {error ? (
          <p id="scan-url-error" role="alert" className="m-0 font-semibold text-[#5c1212]">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {pending ? "Scanning" : "Scan"}
        </Button>
        <Button type="button" variant="outline" onClick={() => setUrl("/demo/lindenmarkt")}>
          Use the Lindenmarkt demo
        </Button>
      </div>
      <p aria-live="polite" className="m-0">
        {pending ? "Scanning the page. This usually takes a few seconds." : ""}
      </p>
    </form>
  );
}
