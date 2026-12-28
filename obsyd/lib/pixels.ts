// Small tools to draw in big pixels on a canvas. Everything lands on whole pixels; the page scales it up.
import { LOGO_PATH } from "./logo";
export type G = CanvasRenderingContext2D;
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export const box = (c: G, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
export function ell(c: G, x: number, y: number, rx: number, ry: number, col: string) {
  c.fillStyle = col; x = Math.round(x); y = Math.round(y); ry = Math.round(ry);
  for (let d = -ry; d <= ry; d++) { const w = Math.round(rx * Math.sqrt(1 - (d / (ry + 0.5)) ** 2)); c.fillRect(x - w, y + d, w * 2 + 1, 1); }
}
export function line(c: G, x0: number, y0: number, x1: number, y1: number, col: string, w = 1) {
  c.fillStyle = col; const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - w / 2), Math.round(y0 + ((y1 - y0) * i) / n - w / 2), w, w);
}
/** A sky: colours from top to bottom, melted into each other by a dither instead of a blur. */
export function sky(c: G, w: number, h: number, cols: string[]) {
  const im = c.createImageData(w, h), p = cols.map(rgb);
  for (let y = 0; y < h; y++) { const f = (y / h) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(f)), k = f - i; for (let x = 0; x < w; x++) { const q = k > BAYER[(y & 3) * 4 + (x & 3)] ? p[i + 1] : p[i], o = (y * w + x) * 4; im.data[o] = q[0]; im.data[o + 1] = q[1]; im.data[o + 2] = q[2]; im.data[o + 3] = 255; } }
  c.putImageData(im, 0, 0);
}
const kept = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (c: G) => void) {
  let s = kept.get(key); if (s) return s; s = document.createElement("canvas"); s.width = w; s.height = h; paint(s.getContext("2d", { willReadFrequently: true })!); kept.set(key, s); return s;
}
/** Light around something, as a dithered halo. */
export function glow(c: G, x: number, y: number, r: number, col: string, power = 1) {
  r = Math.round(r); const pw = Math.round(power * 8) / 8;
  const s = sprite(`g${r}${col}${pw}`, r * 2, r * 2, (g) => { g.fillStyle = col; for (let j = 0; j < r * 2; j++) for (let i = 0; i < r * 2; i++) if ((1 - Math.hypot(i - r, j - r) / r) * pw > BAYER[(j & 3) * 4 + (i & 3)]) g.fillRect(i, j, 1, 1); });
  c.globalAlpha = 0.45; c.drawImage(s, Math.round(x - r), Math.round(y - r)); c.globalAlpha = 1;
}
/** The mark of Obsyd in pixels, `n` wide. */
export const mark = (n: number, col: string) => sprite(`m${n}${col}`, n, n, (g) => {
  g.scale(n / 104, n / 104); g.translate(2, 2); g.fillStyle = col; g.fill(new Path2D(LOGO_PATH), "evenodd");
  const im = g.getImageData(0, 0, n, n), k = rgb(col); for (let i = 0; i < im.data.length; i += 4) { const on = im.data[i + 3] > 105; im.data[i] = k[0]; im.data[i + 1] = k[1]; im.data[i + 2] = k[2]; im.data[i + 3] = on ? 255 : 0; } g.putImageData(im, 0, 0);
});
const GLYPHS: Record<string, string[]> = {
  star: ["...#...", "..###..", "#######", ".#####.", "..###..", ".##.##.", ".#...#."], drop: ["...#...", "..###..", "..###..", ".#####.", "#######", "#######", ".#####."],
  bolt: ["...##..", "..##...", ".##....", ".#####.", "...##..", "..##...", ".##...."], moon: ["..###..", ".##....", "##.....", "##.....", "##.....", ".##....", "..###.."],
  leaf: [".....##", "..####.", ".#####.", ".####..", "####...", "##.....", "#......"], ring: ["..###..", ".#...#.", "#.....#", "#.....#", "#.....#", ".#...#.", "..###.."],
};
const glyph = (k: string, col: string) => sprite(`k${k}${col}`, 7, 7, (g) => { g.fillStyle = col; GLYPHS[k].forEach((r, y) => [...r].forEach((ch, x) => ch === "#" && g.fillRect(x, y, 1, 1))); });
export type Tint = { face: string; hi: string; edge: string; ink: string };
export const GOLD: Tint = { face: "#ffc63d", hi: "#fff0a6", edge: "#a85a12", ink: "#8a430c" };
export const TINTS: Tint[] = [{ face: "#ff7f8e", hi: "#ffd0d2", edge: "#9c2f55", ink: "#7d1f46" }, { face: "#56dfc0", hi: "#c9fff0", edge: "#14776f", ink: "#0d5f5c" }, { face: "#a88bff", hi: "#e2d8ff", edge: "#4f36a8", ink: "#40298f" }, { face: "#ffa04d", hi: "#ffe0b0", edge: "#a3441a", ink: "#833311" }, { face: "#62b6ff", hi: "#d3edff", edge: "#1f5aa6", ink: "#184886" }];
export const KINDS = ["star", "drop", "moon", "bolt", "leaf"];
/** A coin turning on itself: its thickness shows on the side as it turns. `k`: a glyph, or "mark" for the dev coin. */
export function coin(c: G, x: number, y: number, r: number, t: Tint, a: number, k: string) {
  const s = Math.abs(Math.cos(a)), w = Math.max(1, Math.round(r * s)), side = Math.sin(a) * Math.cos(a) > 0 ? 1 : -1, d = Math.round(r * 0.3 * Math.abs(Math.sin(a))) + 1;
  x = Math.round(x); y = Math.round(y);
  for (let i = d; i > 0; i--) ell(c, x + i * side, y, w, r, t.edge);
  ell(c, x, y, w, r, t.hi); ell(c, x, y, Math.max(0, w - 1), r - 1, t.face);
  if (r > 7 && w > 4) { ell(c, x, y, w - 2, r - 2, t.edge); ell(c, x, y, w - 3, r - 3, t.face); }
  const n = Math.round(r * (k === "mark" ? 1.35 : 1.1)), gw = Math.round(n * s); if (gw > 1) c.drawImage(k === "mark" ? mark(n, t.ink) : glyph(k, t.ink), x - (gw >> 1), y - (n >> 1), gw, n);
}
/** The character of Obsyd: its mark, with an outline, hopping a little. */
export function pal(c: G, x: number, y: number, n: number, t: number, col = "#fefefe", out = "#2a2030") {
  const hop = Math.round(Math.abs(Math.sin(t * 3)) * 2), o = mark(n, out), X = Math.round(x), Y = Math.round(y - n - hop);
  for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.drawImage(o, X + i, Y + j); c.drawImage(mark(n, col), X, Y);
}
