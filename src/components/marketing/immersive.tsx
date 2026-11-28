"use client";

import { useEffect, useRef, useState } from "react";
import { LinenCanvas } from "@/components/marketing/linen-canvas";
import { useMedia } from "@/components/marketing/use-media";

/** Decorative seeded ASCII field. Not scan output. */
const ASCII = (() => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const chars = " .,:;-=+*/\\{}<>01#";
  let out = "";
  for (let y = 0; y < 96; y++) {
    for (let x = 0; x < 260; x++) {
      const v = (Math.sin(x * 0.07 + y * 0.11) + Math.sin(x * 0.023 - y * 0.05) + rand() * 1.4) / 3.4 + 0.35;
      out += chars[Math.max(0, Math.min(chars.length - 1, Math.floor(v * chars.length)))];
    }
    out += "\n";
  }
  return out;
})();
const ASCII_SMALL = ASCII.split("\n")
  .slice(0, 14)
  .map((line) => line.slice(30, 70))
  .join("\n");

type Tile = { k: "site" | "fig" | "diff" | "ba" | "val"; l: string; c: "find" | "fix"; d: number };

function Thumb({ t }: { t: Tile }) {
  let body: React.ReactNode;
  if (t.k === "site")
    body = (
      <div>
        <div className="bar" style={{ width: "40%", background: "#c9c9c4" }} />
        <div style={{ border: "1.5px dashed #B3261E", padding: 3, margin: "6px 0", color: "#AAAAAA" }}>Incl. VAT, free delivery</div>
        <div className="bar" />
        <div className="bar" style={{ width: "70%" }} />
        <b style={{ color: "#B3261E" }}>2.32:1 · below 4.5:1</b>
      </div>
    );
  else if (t.k === "fig")
    body = (
      <div style={{ fontFamily: "var(--mono)" }}>
        <div>▾ Payment / Mobile</div>
        <div style={{ paddingLeft: 8 }}>▾ Button/Primary</div>
        <div style={{ paddingLeft: 16, background: "#F6EEDC", outline: "1px solid #8A6514" }}>Label #FFF</div>
        <div style={{ paddingLeft: 16 }}>Background</div>
      </div>
    );
  else if (t.k === "diff")
    body = (
      <div style={{ fontFamily: "var(--mono)", fontSize: 9 }}>
        <div style={{ background: "#fbe9e7" }}>{"- <button>"}</div>
        <div style={{ background: "#e6f2ea" }}>{"+ <button aria-label"}</div>
        <div style={{ background: "#e6f2ea" }}>{'+   ="Open cart">'}</div>
      </div>
    );
  else if (t.k === "ba")
    body = (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
        <div style={{ border: "1px solid #ddd", padding: 4, color: "#AAAAAA" }}>Aa 2.32</div>
        <div style={{ border: "1px solid #ddd", padding: 4, color: "#595959" }}>Aa 7.00</div>
      </div>
    );
  else
    body = (
      <div>
        {["Contrast 7.00:1 pass", "Threshold 4.5:1", "Manual: alt text"].map((line, i) => (
          <div key={line} style={{ display: "flex", gap: 4 }}>
            <span style={{ color: i < 2 ? "#1E6B3A" : "#8A5200" }}>{i < 2 ? "✓" : "!"}</span>
            {line}
          </div>
        ))}
      </div>
    );
  return (
    <div className={`th ${t.c}`} style={{ transitionDelay: `${t.d}ms` }}>
      <div className="lb">
        <span>{t.l}</span>
        <span>Second Pass</span>
      </div>
      {body}
      <pre className="asc" style={{ transitionDelay: `${t.d + 150}ms` }}>
        {ASCII_SMALL}
      </pre>
    </div>
  );
}

const COLS: Tile[][] = [
  [
    { k: "site", l: "Website finding", c: "find", d: 0 },
    { k: "ba", l: "Before / after", c: "fix", d: 240 },
    { k: "val", l: "Validation", c: "fix", d: 480 },
  ],
  [
    { k: "fig", l: "Figma layer", c: "find", d: 120 },
    { k: "diff", l: "Code diff", c: "fix", d: 360 },
  ],
  [
    { k: "diff", l: "Code diff", c: "fix", d: 200 },
    { k: "site", l: "Website finding", c: "find", d: 440 },
    { k: "ba", l: "Before / after", c: "fix", d: 600 },
  ],
  [
    { k: "val", l: "Validation report", c: "fix", d: 300 },
    { k: "fig", l: "Figma layer", c: "find", d: 540 },
  ],
];

/**
 * Immersive section (DESIGN.md 3.1): ASCII field, staggered UI thumbnails, linen above and a striped
 * textile below, and a readable editorial panel. Scroll only changes opacity and a modest parallax;
 * it never hijacks scrolling. Reduced motion or the pause button shows the final composition.
 */
export function Immersive() {
  const ref = useRef<HTMLElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const [paused, setPaused] = useState(false);
  const [stage, setStage] = useState(5);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce || paused) {
      setStage(5);
      if (top.current) top.current.style.transform = "";
      if (bottom.current) bottom.current.style.transform = "";
      return;
    }
    let visible = false;
    let raf = 0;
    const tick = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
      setStage(p < 0.2 ? 1 : p < 0.33 ? 2 : p < 0.46 ? 3 : p < 0.6 ? 4 : 5);
      const y = (p - 0.5) * 48;
      if (top.current) top.current.style.transform = `translateY(${y}px)`;
      if (bottom.current) bottom.current.style.transform = `translateY(${-y * 0.6}px)`;
    };
    const onScroll = () => {
      if (visible && !raf) raf = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) tick();
    });
    observer.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduce, paused]);

  return (
    <section className="imm ed" ref={ref} data-stage={stage} aria-labelledby="imm-h">
      <pre className="ascii" aria-hidden="true">
        {ASCII}
      </pre>
      <div className="mosaic" aria-hidden="true">
        {COLS.map((col, i) => (
          <div className="mcol" key={i}>
            {col.map((tile, j) => (
              <Thumb key={j} t={tile} />
            ))}
          </div>
        ))}
      </div>
      <div className="fabric ftop" ref={top}>
        <LinenCanvas k="immTop" />
      </div>
      <div className="fabric fbot" ref={bottom}>
        <LinenCanvas k="immBot" />
      </div>
      <div className="grain" aria-hidden="true" />
      <div className="panel">
        <h2 id="imm-h">
          From first design to a <em>better experience.</em>
        </h2>
        <p>Find accessibility barriers before your users do. Improve designs, websites and code with confidence.</p>
        <hr />
        <div className="foot">Detect. Recommend. Validate.</div>
      </div>
      <p className="capnote">Illustrative thumbnails. Figma checks and validation reports are planned, not available yet.</p>
      {!reduce ? (
        <button type="button" className="btn secondary sm pause" aria-pressed={paused} onClick={() => setPaused(!paused)}>
          {paused ? "Play scroll effects" : "Pause scroll effects"}
        </button>
      ) : null}
    </section>
  );
}
