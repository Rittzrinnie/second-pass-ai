"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SAMPLE_CHECKOUT } from "@/lib/code-check/sample";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Finding = {
  ruleId: string;
  severity: string;
  wcag: string[];
  message: string;
  line: number;
};

export function CodeEditor() {
  const router = useRouter();
  const [code, setCode] = useState(SAMPLE_CHECKOUT);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [status, setStatus] = useState("Checking the sample.");
  const [error, setError] = useState("");

  useEffect(() => {
    const handle = setTimeout(async () => {
      setStatus("Checking");
      try {
        const response = await fetch("/api/v1/code-check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, filename: "Checkout.jsx", axe: true }),
        });
        const data = (await response.json()) as { findings?: Finding[]; error?: string };
        if (!response.ok) {
          setError(data.error || "The check failed.");
          return;
        }
        setError("");
        setFindings(data.findings || []);
        setStatus(`${data.findings?.length ?? 0} issues`);
      } catch {
        setError("The check failed.");
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [code]);

  async function review() {
    const response = await fetch("/api/code-checks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, filename: "Checkout.jsx" }),
    });
    const data = (await response.json()) as { id?: string; error?: string };
    if (!response.ok || !data.id) {
      setError(data.error || "Could not open the review.");
      return;
    }
    router.push(`/scans/${data.id}`);
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="code">JSX, HTML, or CSS</Label>
        <Textarea
          id="code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className="min-h-80 font-mono"
          spellCheck={false}
          aria-describedby="code-hint"
        />
        <p id="code-hint" className="m-0">
          The check runs as you type. Review fixes opens the same Approve and Run flow used for page scans.
        </p>
      </div>
      <p aria-live="polite" className="m-0">{status}</p>
      {error ? <p role="alert" className="m-0 font-semibold text-[#5c1212]">{error}</p> : null}
      <ul className="m-0 grid list-none gap-3 p-0">
        {findings.map((finding) => (
          <li key={`${finding.ruleId}-${finding.line}`} className="border-2 border-[#3f3a34] bg-white p-3">
            <p className="m-0 font-semibold">
              Line {finding.line} · {finding.severity} · {finding.ruleId}
            </p>
            <p className="m-0">{finding.message}</p>
            <p className="m-0">WCAG {finding.wcag.join(", ") || "mapped in the review"}</p>
          </li>
        ))}
      </ul>
      <Button type="button" onClick={review}>Review fixes</Button>
    </div>
  );
}
