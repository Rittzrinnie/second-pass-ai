"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Website Check form. Calls the existing POST /api/scan with { url } only.
 * The scan runs inside that one request, so progress is indeterminate: the backend exposes no stages yet.
 */
export function ScanForm({ grok, signedIn }: { grok: boolean; signedIn: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("/demo/lindenmarkt");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!url.trim()) {
      setError("Enter a full web address, for example https://example.com, or a path such as /demo/lindenmarkt.");
      input.current?.focus();
      return;
    }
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
        input.current?.focus();
        return;
      }
      router.push(`/scans/${data.id}`);
    } catch {
      setError("The scan failed. Nothing was saved. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={pending}>
      <div className="field">
        <label htmlFor="scan-url">Website address</label>
        <input
          ref={input}
          className="inp"
          id="scan-url"
          name="url"
          type="text"
          inputMode="url"
          required
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          aria-describedby={error ? "scan-url-hint scan-url-error" : "scan-url-hint"}
          aria-invalid={error ? true : undefined}
          autoComplete="url"
          disabled={pending}
        />
        <p id="scan-url-hint" className="hint">
          A full URL, or a path on this app such as /demo/lindenmarkt.
        </p>
        {error ? (
          <p id="scan-url-error" role="alert" className="err">
            {error}
          </p>
        ) : null}
      </div>

      <fieldset className="opts">
        <legend>Scope</legend>
        <label className="opt">
          <input type="radio" name="scope" value="page" defaultChecked disabled={pending} />
          <span>
            <b>This page only</b>
            <span>One page, desktop viewport 1280 × 900.</span>
          </span>
        </label>
        <label className="opt">
          <input type="radio" name="scope" value="site" disabled aria-describedby="scope-site-why" />
          <span>
            <b>
              Entire website <span className="pill plan">Connected sites only</span>
            </b>
            <span id="scope-site-why">
              Crawls run for sites you have connected and verified, up to their page limit. <Link href="/sites/new">Connect a site</Link>.
            </span>
          </span>
        </label>
        <label className="opt">
          <input type="radio" name="scope" value="selected" disabled aria-describedby="scope-sel-why" />
          <span>
            <b>
              Selected pages <span className="pill plan">Planned</span>
            </b>
            <span id="scope-sel-why">Choosing individual pages is not available yet.</span>
          </span>
        </label>
      </fieldset>

      <div className="callout">
        <h2>Limits and privacy</h2>
        <ul>
          <li>{signedIn ? "Up to 30 scans an hour for your account." : "Up to 8 scans an hour from one network. Sign in to keep results in your workspace."}</li>
          <li>Only public addresses can be scanned. Private, local and internal addresses are refused.</li>
          <li>
            {grok
              ? "Explanations are requested from Grok. If that call fails, saved explanations are used."
              : "Explanations and suggested fixes come from saved templates. No AI model is called."}
          </li>
          <li>Results are saved so you can open them again. Automatic deletion after a set period is not in place yet.</li>
        </ul>
      </div>

      <div className="row">
        <button type="submit" className="btn primary" disabled={pending}>
          {pending ? <span className="spin" aria-hidden="true" /> : null}
          {pending ? "Scanning" : "Scan"}
        </button>
        <button type="button" className="btn secondary" disabled={pending} onClick={() => setUrl("/demo/lindenmarkt")}>
          Use the Lindenmarkt demo
        </button>
      </div>
      <p role="status" className="hint" style={{ marginTop: 12 }}>
        {pending ? "Checking accessibility. The page opens in a browser, then the checks run. This usually takes a few seconds; there is no exact completion time." : ""}
      </p>
    </form>
  );
}
