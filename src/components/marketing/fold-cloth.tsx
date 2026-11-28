"use client";

import { useEffect, useRef } from "react";
import { LINEN, weave } from "@/lib/marketing/linen";
import { useMedia } from "@/components/marketing/use-media";

/** A sheet of linen whose corner folds back as the section scrolls into view. Decorative. */
export function FoldCloth() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  useEffect(() => {
    const cv = ref.current;
    const parent = cv?.parentElement;
    const ctx = cv?.getContext("2d");
    if (!cv || !parent || !ctx) return;
    let front: HTMLCanvasElement | null = null;
    let back: HTMLCanvasElement | null = null;
    let raf = 0;
    let visible = false;
    let lastK = -1;
    let dead = false;
    const box = parent.getBoundingClientRect();
    const W = 960;
    const H = Math.max(300, Math.round((960 * box.height) / Math.max(1, box.width)));
    cv.width = W;
    cv.height = H;
    const base = { ...LINEN.fold, w: W, h: H };
    const hem = () => {
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(W + 5, -5);
      for (let y = 0; y <= H; y += 12) ctx.lineTo(W - 14 - 8 * Math.sin(y * 0.021) - 4 * Math.sin(y * 0.057), y);
      for (let x = W; x >= 0; x -= 12) ctx.lineTo(x, H - 16 - 9 * Math.sin(x * 0.017 + 1) - 4 * Math.sin(x * 0.05));
      ctx.lineTo(-5, H + 5);
      ctx.closePath();
    };
    const half = (K: number, below: boolean) => {
      ctx.beginPath();
      if (below) {
        ctx.moveTo(-10, -10);
        ctx.lineTo(K + 20, -10);
        ctx.lineTo(-10, K + 20);
      } else {
        ctx.moveTo(K + 20, -10);
        ctx.lineTo(W + H + 40, -10);
        ctx.lineTo(W + H + 40, W + H + 40);
        ctx.lineTo(-10, W + H + 40);
        ctx.lineTo(-10, K + 20);
      }
      ctx.closePath();
    };
    const draw = (K: number) => {
      if (!front || !back) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const folded = K < W + H - 20;
      if (folded) {
        ctx.save();
        half(K, false);
        ctx.clip();
        const g = ctx.createLinearGradient(K / 2, K / 2, K / 2 + 46, K / 2 + 46);
        g.addColorStop(0, "rgba(0,0,0,.45)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      ctx.save();
      hem();
      ctx.clip();
      half(K, true);
      ctx.clip();
      ctx.drawImage(front, 0, 0);
      const A = [W, K - W];
      const B = [K - H, H];
      const C = [K - H, K - W];
      if (folded) {
        ctx.save();
        ctx.filter = "blur(14px)";
        ctx.fillStyle = "rgba(0,0,0,.5)";
        ctx.beginPath();
        ctx.moveTo(A[0] - 10, A[1] - 8);
        ctx.lineTo(B[0] - 10, B[1] - 8);
        ctx.lineTo(C[0] - 22, C[1] - 20);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      if (folded) {
        const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(A[0], A[1]);
        ctx.quadraticCurveTo((A[0] + C[0]) / 2 - 6, (A[1] + C[1]) / 2 + 10, C[0], C[1]);
        ctx.quadraticCurveTo((B[0] + C[0]) / 2 + 10, (B[1] + C[1]) / 2 - 6, B[0], B[1]);
        ctx.closePath();
        ctx.clip();
        ctx.setTransform(0, -1, -1, 0, K, K);
        ctx.drawImage(back, 0, 0);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const g = ctx.createLinearGradient(M[0], M[1], C[0], C[1]);
        g.addColorStop(0, "rgba(255,255,255,.22)");
        g.addColorStop(0.35, "rgba(255,255,255,.04)");
        g.addColorStop(1, "rgba(0,0,0,.38)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,.18)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(A[0], A[1]);
        ctx.lineTo(B[0], B[1]);
        ctx.stroke();
        ctx.restore();
      }
    };
    const kFor = (progress: number) => {
      const t = Math.min(1, Math.max(0, (progress - 0.12) / 0.4));
      const e = t * t * (3 - 2 * t);
      return (W + H + 40) * (1 - e) + 0.66 * (W + H) * e;
    };
    const progress = () => {
      const section = parent.parentElement ?? parent;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight;
      return Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
    };
    const tick = () => {
      raf = 0;
      const K = reduce ? 0.66 * (W + H) : kFor(progress());
      if (Math.abs(K - lastK) > 0.5) {
        lastK = K;
        draw(K);
      }
    };
    const onScroll = () => {
      if (visible && !raf) raf = requestAnimationFrame(tick);
    };
    const build = () => {
      if (dead) return;
      front = document.createElement("canvas");
      weave(front, base);
      back = document.createElement("canvas");
      weave(back, { ...base, seed: 23, amp: 10, pal: ["#56664f"], warp: "#3b4737", gain: 1.45 });
      cv.classList.add("ready");
      tick();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !front) {
          if ("requestIdleCallback" in window) window.requestIdleCallback(build, { timeout: 500 });
          else setTimeout(build, 0);
        } else if (visible) tick();
      },
      { rootMargin: "200px" },
    );
    observer.observe(cv);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      dead = true;
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduce]);
  return <canvas ref={ref} className="linen" aria-hidden="true" />;
}
