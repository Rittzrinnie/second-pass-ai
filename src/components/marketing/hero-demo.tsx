"use client";

import { useState } from "react";
import { contrastRatio } from "@/lib/code-check/contrast";

const OPTIONS = ["#AAAAAA", "#767676", "#595959"];

/** A real contrast calculation with the WCAG formula, on a sample sentence. Labelled as an example. */
export function HeroDemo() {
  const [color, setColor] = useState(OPTIONS[0]);
  const ratio = contrastRatio(color, "#FFFFFF") ?? 1;
  const pass = ratio >= 4.5;
  return (
    <div className="demo" role="group" aria-labelledby="demo-h">
      <div className="tag">
        <span id="demo-h" style={{ fontWeight: 600, color: "var(--text)", fontSize: 14 }}>
          Try a contrast fix
        </span>
        <span className="pill fx">Example · live calculation</span>
      </div>
      <div className="sample">
        <p style={{ color }}>Free returns within 30 days. Delivery in 2 to 4 working days.</p>
      </div>
      <fieldset className="sw">
        <legend>Text color on white</legend>
        {OPTIONS.map((option) => (
          <label key={option}>
            <input type="radio" name="demo-color" checked={color === option} onChange={() => setColor(option)} />
            <span className="chip" style={{ background: option }} />
            {option}
          </label>
        ))}
      </fieldset>
      <div className="verdict" aria-live="polite">
        <b>{ratio.toFixed(2)}:1</b>
        <span className={pass ? "ok" : "bad"} style={{ fontWeight: 600 }}>
          {pass ? "✓ Passes" : "✕ Fails"} the 4.5:1 minimum for normal text
        </span>
      </div>
      <p style={{ fontSize: 13, lineHeight: "18px", color: "var(--text-muted)", margin: "12px 0 0" }}>
        Computed with the WCAG formula. This checks contrast only, not the whole page.
      </p>
    </div>
  );
}
