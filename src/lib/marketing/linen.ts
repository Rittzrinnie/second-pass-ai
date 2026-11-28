/**
 * Procedural woven linen, generated in the browser on a canvas (DESIGN.md section 3.1: original
 * textile, no copied imagery). Plain weave with a thread period of about 3 px, slub noise along each
 * thread, and a fold height field that shades the cloth. Pure pixel maths; no DOM other than the canvas.
 */

type Shape = (x: number, y: number, w: number, h: number) => number;
type Fold = (x: number, y: number, w: number, h: number) => [number, number, number] | null;

export type LinenOptions = {
  w: number;
  h: number;
  angle: number;
  amp: number;
  thread: number;
  seed: number;
  pal: string[];
  warp?: string;
  gain?: number;
  bands?: { h: number; off: number };
  shape?: Shape | null;
  cast?: Shape | null;
  fold?: Fold | null;
  flapShadow?: Shape | null;
};

const hash = (i: number, j: number, s: number) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

export function weave(canvas: HTMLCanvasElement, o: LinenOptions) {
  const W = o.w;
  const H = o.h;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const ca = Math.cos(o.angle);
  const sa = Math.sin(o.angle);
  const A = o.amp;
  const p = o.thread;
  const seed = o.seed;
  const hf = (t: number, s: number) =>
    A * (0.62 * Math.sin(t * 0.0105 + 0.8 + s * 0.0021) + 0.3 * Math.sin(t * 0.024 + 2.1 + Math.sin(s * 0.004) * 1.6) + 0.12 * Math.sin(t * 0.055 + s * 0.006));
  const pal = o.pal.map(rgb);
  const warpC = o.warp ? rgb(o.warp) : null;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4;
      let a = 1;
      let flap = false;
      let sh = 1;
      if (o.shape) {
        const e = o.shape(x, y, W, H);
        if (e <= 0) {
          if (o.cast) {
            const c = o.cast(x, y, W, H);
            if (c > 0) {
              d[k] = 0;
              d[k + 1] = 0;
              d[k + 2] = 0;
              d[k + 3] = c * 255;
            }
          }
          continue;
        }
        a = Math.min(1, e / 2.2);
        sh = 0.5 + 0.5 * Math.min(1, e / 26);
      }
      let X = x;
      let Y = y;
      if (o.fold) {
        const r = o.fold(x, y, W, H);
        if (r) {
          X = r[0];
          Y = r[1];
          flap = true;
          sh *= r[2];
        } else if (o.flapShadow) sh *= o.flapShadow(x, y, W, H);
      }
      const t = X * ca + Y * sa;
      const s = -X * sa + Y * ca;
      const h1 = hf(t, s);
      const h2 = hf(t + 1.5, s);
      const slope = (h2 - h1) / 1.5;
      let shade = 0.78 + slope * 1.25 + h1 * 0.004;
      if (flap) shade = 0.9 + slope * 0.4;
      shade = Math.max(0.16, Math.min(1.3, shade)) * sh;
      const u = X + h1 * 0.4 * -sa;
      const v = Y + h1 * 0.4 * ca;
      const i = Math.floor(u / p);
      const j = Math.floor(v / p);
      const fu = u / p - i;
      const fv = v / p - j;
      const over = ((i + j) & 1) === 1;
      const prof = Math.sin(Math.PI * (over ? fu : fv));
      const slub = over ? hash(i, Math.floor(v / (19 + hash(i, 1, seed) * 30)), seed) : hash(Math.floor(u / (23 + hash(2, j, seed) * 30)), j, seed + 3);
      const tone = (over ? 0.82 + 0.22 * hash(i, 0, seed) : 0.74 + 0.24 * hash(0, j, seed)) + 0.16 * (slub - 0.5);
      let val = tone * (0.42 + 0.58 * Math.pow(Math.max(prof, 0), 0.55));
      if (prof < 0.16) val *= 0.5;
      let c: number[];
      if (o.bands) {
        const bi = Math.floor((v + o.bands.off) / o.bands.h);
        c = pal[((bi % pal.length) + pal.length) % pal.length];
      } else c = pal[0];
      if (over && warpC) c = [(c[0] + warpC[0]) / 2, (c[1] + warpC[1]) / 2, (c[2] + warpC[2]) / 2];
      if (flap) c = [c[0] * 1.25 + 18, c[1] * 1.25 + 16, c[2] * 1.25 + 12];
      const g = (hash(x, y, seed + 9) - 0.5) * 16;
      const f = val * shade * (o.gain || 1.7);
      d[k] = Math.min(255, c[0] * f + g);
      d[k + 1] = Math.min(255, c[1] * f + g);
      d[k + 2] = Math.min(255, c[2] * f + g);
      d[k + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Textile palettes use the DESIGN.md 2.1 samples (olive, rust, ochre, shadow) as thread colours. */
export const LINEN = {
  heroDrape: {
    w: 900, h: 560, angle: 0.55, amp: 34, thread: 3.1, seed: 3, pal: ["#283329"], warp: "#1d271c", gain: 1.65,
    shape: (x, y, W, H) => {
      const edge = H * (0.98 - 0.55 * (x / W)) + 28 * Math.sin(x * 0.012) + 16 * Math.sin(x * 0.031 + 1);
      return Math.min(edge - y, x - W * 0.08 + y * 0.25);
    },
  },
  immTop: {
    w: 1300, h: 420, angle: 0.42, amp: 30, thread: 3, seed: 5, pal: ["#283329"], warp: "#18211a", gain: 1.6,
    shape: (x, y, W, H) => H * (0.92 - 0.5 * (x / W)) + 24 * Math.sin(x * 0.01 + 0.5) + 12 * Math.sin(x * 0.027) - y,
  },
  immBot: {
    w: 1300, h: 340, angle: -0.3, amp: 26, thread: 3, seed: 9,
    pal: ["#81230A", "#4F2902", "#9a5a14", "#283329", "#81230A", "#6b3a0c", "#0C1108"], warp: "#2a1608", bands: { h: 26, off: 0 }, gain: 1.55,
    shape: (x, y, W, H) => y - (H * (0.42 - 0.2 * Math.sin((x / W) * 3.1)) + 18 * Math.sin(x * 0.016)),
  },
  closeBand: {
    w: 1300, h: 260, angle: -0.2, amp: 24, thread: 3, seed: 13,
    pal: ["#81230A", "#283329", "#4F2902", "#9a5a14", "#0C1108", "#283329"], warp: "#2a1608", bands: { h: 30, off: 6 }, gain: 1.55,
    shape: (x, y, W, H) => y - (H * 0.3 + 40 * Math.sin(x * 0.006 + 1) + 14 * Math.sin(x * 0.02)),
  },
  measureBand: { w: 1100, h: 620, angle: 0.8, amp: 40, thread: 3.2, seed: 21, pal: ["#283329"], warp: "#141a12", gain: 1.35 },
  fold: { w: 960, h: 600, angle: 0.7, amp: 30, thread: 3, seed: 17, pal: ["#283329"], warp: "#1a2219", gain: 1.6 },
} satisfies Record<string, LinenOptions>;

export type LinenKey = keyof typeof LINEN;
