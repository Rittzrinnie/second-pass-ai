"use client";

import { useEffect, useRef } from "react";
import { LINEN, weave, type LinenKey } from "@/lib/marketing/linen";

/** Decorative woven cloth. Rendered once, when it first nears the viewport, in idle time. */
export function LinenCanvas({ k, className }: { k: LinenKey; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let done = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || done) return;
        done = true;
        observer.disconnect();
        const run = () => {
          try {
            weave(canvas, LINEN[k]);
            canvas.classList.add("ready");
          } catch {
            /* Decorative only: a failed render leaves the dark background. */
          }
        };
        if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 600 });
        else setTimeout(run, 0);
      },
      { rootMargin: "300px" },
    );
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [k]);
  return <canvas ref={ref} className={`linen ${className ?? ""}`} aria-hidden="true" />;
}
