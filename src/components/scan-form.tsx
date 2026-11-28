"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_SELECTED_PAGES } from "@/lib/scan-scope-limits";
import { RETENTION_DAYS } from "@/lib/retention";

/**
 * Website Check form. Calls the existing POST /api/scan with { url } only.
 * The scan runs inside that one request, so progress is indeterminate: the backend exposes no stages yet.
 */
export function ScanForm({ grok, signedIn }: { grok: boolean; signedIn: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("/demo/lindenmarkt");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [scope, setScope] = useState<"page" | "selected">("page");
  const [pagesText, setPagesText] = useState("");
  const [pagesError, setPagesError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const pagesInput = useRef<HTMLTextAreaElement>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!url.trim()) {
      setError("Enter a full web address, for example https://example.com, or a path such as /demo/lindenmarkt.");
      input.current?.focus();
      return;
    }
    setPagesError("");
    const urls = pagesText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (scope === "selected" && (urls.length === 0 || urls.length > MAX_SELECTED_PAGES)) {
      setPagesError(`List between 1 and ${MAX_SELECTED_PAGES} pages, one per line.`);
      pagesInput.current?.focus();
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scope === "selected" ? { url, scope, urls } : { url }),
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
          <input type="radio" name="scope" value="page" checked={scope === "page"} onChange={() => setScope("page")} disabled={pending} />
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
          <input
            type="radio"
            name="scope"
            value="selected"
            checked={scope === "selected"}
            onChange={() => setScope("selected")}
            disabled={pending || !signedIn}
            aria-describedby="scope-sel-why"
          />
          <span>
            <b>
              Selected pages {signedIn ? null : <span className="pill plan">Sign in</span>}
            </b>
            <span id="scope-sel-why">
              {signedIn ? `Up to ${MAX_SELECTED_PAGES} pages on the same site.` : <>Up to {MAX_SELECTED_PAGES} pages on the same site. <Link href="/sign-in">Sign in</Link> to choose pages.</>}
            </span>
          </span>
        </label>
      </fieldset>

      {scope === "selected" ? (
        <div className="field">
          <label htmlFor="scan-pages">Pages to scan</label>
          <textarea
            ref={pagesInput}
            id="scan-pages"
            className="inp"
            rows={5}
            value={pagesText}
            onChange={(event) => setPagesText(event.target.value)}
            aria-describedby={pagesError ? "scan-pages-hint scan-pages-error" : "scan-pages-hint"}
            aria-invalid={pagesError ? true : undefined}
            disabled={pending}
            placeholder={"/checkout\n/cart"}
          />
          <p id="scan-pages-hint" className="hint">
            One full URL or path per line, on the same site as the address above. The address above is not scanned unless you list it.
          </p>
          {pagesError ? (
            <p id="scan-pages-error" role="alert" className="err">
              {pagesError}
            </p>
          ) : null}
        </div>
      ) : null}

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
          <li>Results and reports are kept for {RETENTION_DAYS} days after the scan, then deleted. Download a report to keep a copy.</li>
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
