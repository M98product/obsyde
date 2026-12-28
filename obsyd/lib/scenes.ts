// The five animated scenes of Obsyd, drawn from scratch in code. Each has what never moves (still) and what does (move).
// g: the line of the ground. x: where the action is. m: the mouse, from -1 to 1.
import { GOLD, KINDS, TINTS, box, coin, ell, glow, line, pal, rng, sky, type G } from "./pixels";
export type Scene = { still(c: G, w: number, h: number, g: number, x: number): void; move(c: G, t: number, w: number, h: number, g: number, x: number, m: number): void };
const stars = (c: G, w: number, h: number, n: number, seed: number, cols = ["#ffffff", "#9fb4ff"]) => { const r = rng(seed); for (let i = 0; i < n; i++) box(c, r() * w, r() * h, 1, r() > 0.85 ? 2 : 1, cols[r() > 0.5 ? 1 : 0]); };
const hills = (c: G, w: number, h: number, base: number, amp: number, col: string, k: number, top?: string) => { for (let x = 0; x < w; x++) { const y = Math.round(base - amp * (0.5 + 0.5 * Math.sin(x * k) * Math.cos(x * k * 0.37 + 1))); box(c, x, y, 1, h - y, col); if (top) box(c, x, y, 1, 2, top); } };
const cloud = (c: G, x: number, y: number, s: number, col: string, hi: string) => { ell(c, x, y, 12 * s, 4 * s, col); ell(c, x - 5 * s, y - 3 * s, 6 * s, 4 * s, col); ell(c, x + 4 * s, y - 4 * s, 7 * s, 5 * s, hi); };

/* One tree, many fruits: the coins of the projects grow on it, and what they bring runs down to the coin at its foot. */
const FRUIT = [[-38, -52], [-22, -72], [4, -80], [27, -68], [41, -48]];
const grove: Scene = {
  still(c, w, h, g, x) {
    sky(c, w, h, ["#130f3a", "#23306f", "#1f6a83", "#3aa88f", "#0c3a3c"]); stars(c, w, g * 0.6, w / 5, 3);
    hills(c, w, h, g - 4, 26, "#1b5a6c", 0.021); hills(c, w, h, g + 2, 14, "#12454f", 0.034); 
    box(c, 0, g, w, h - g, "#0d2f35"); box(c, 0, g, w, 2, "#5fe0a0"); box(c, 0, g + 2, w, 3, "#1f7a5c"); const r = rng(9); for (let i = 0; i < w / 4; i++) box(c, r() * w, g - 2, 1, 2, "#5fe0a0");
    for (const [i, j] of FRUIT) line(c, x, g - 34, x + i * 0.8, g + j * 0.86, "#5b2c4c", 3);
    for (let y = 0; y < 40; y++) { const k = 5 + Math.max(0, y - 28) * 0.7; box(c, x - k, g - 40 + y, k * 2, 1, "#6e3657"); box(c, x - k, g - 40 + y, 2, 1, "#9c5478"); }
    const r2 = rng(21); for (let i = 0; i < 26; i++) { const a = r2() * 6.3, d = Math.sqrt(r2()); ell(c, x + Math.cos(a) * d * 40, g - 64 + Math.sin(a) * d * 17, 7 + r2() * 5, 6 + r2() * 3, ["#a93f8c", "#cf5aa0", "#8a3080"][i % 3]); }
    for (let i = 0; i < 60; i++) { const a = r2() * 6.3, d = Math.sqrt(r2()); box(c, x + Math.cos(a) * d * 46, g - 67 + Math.sin(a) * d * 20, 2, 1, i % 2 ? "#ff9ccb" : "#ffc7dd"); }
  },
  move(c, t, w, h, g, x, m) {
    for (let i = 0; i < w; i += 3) { const y = 14 + Math.sin(i * 0.035 + t * 0.5) * 7 + Math.sin(i * 0.013 - t * 0.3) * 6, n = 8 + Math.sin(i * 0.08 + t) * 5; if (Math.abs(i - x) > 50) { c.globalAlpha = 0.3; box(c, i, y, 2, n, "#6dffc4"); c.globalAlpha = 0.18; box(c, i, y + n, 2, n * 0.8, "#b48bff"); c.globalAlpha = 1; } }
    glow(c, x, g - 13, 32, "#ffc63d", 0.8 + Math.sin(t * 2) * 0.12);
    FRUIT.forEach(([i, j], k) => { const sw = Math.sin(t * 1.3 + k * 1.7) * 2 + m * 2, fx = x + i, fy = g + j + 12, q = (t * 0.35 + k * 0.2) % 1;
      line(c, fx, fy - 13, fx + sw, fy - 6, "#ffd9ea"); coin(c, fx + sw, fy, 6, TINTS[k], Math.sin(t * 0.9 + k) * 0.9, KINDS[k]);
      const px = q < 0.6 ? fx + (x - fx) * (q / 0.6) : x, py = q < 0.6 ? fy + (g - 36 - fy) * (q / 0.6) : g - 36 + ((q - 0.6) / 0.4) * 20; box(c, px - 1, py - 1, 3, 3, "#fff0a6"); });
    coin(c, x, g - 14, 13, GOLD, t * 1.1, "mark"); pal(c, x + 34, g, 22, t);
    for (let i = 0; i < 12; i++) if (Math.sin(t * 2 + i * 2.1) > 0) box(c, (i * 47 + Math.sin(t * 0.6 + i) * 9 + w) % w, g - 8 - ((i * 13) % 34) + Math.cos(t + i) * 3, 1, 1, "#f6ff9a");
    for (let i = 0; i < 8; i++) { const q = (t * 0.12 + i / 8) % 1; box(c, x - 40 + ((i * 31) % 84) + Math.sin(t + i) * 5, g - 50 + q * 50, 2, 1, "#ff9ccb"); }
  },
};

/* A volcano of obsidian: a new coin comes out of the crater, turns in the light, and leaves. */
const crater: Scene = {
  still(c, w, h, g, x) {
    sky(c, w, h, ["#1d0f3d", "#4b1c66", "#a12f6b", "#f0623f", "#3a1226"]); stars(c, w, g * 0.5, w / 7, 5, ["#ffffff", "#ffb3d9"]);
    hills(c, w, h, g - 2, 20, "#6b1f55", 0.027); hills(c, w, h, g + 6, 12, "#451642", 0.04);
    const top = g - 44; for (let y = top; y < h; y++) { const k = 15 + (y - top) * 0.95 + Math.sin(y * 0.6) * 1.5; box(c, x - k, y, k * 2, 1, "#2b2334"); box(c, x - k, y, k * 0.7, 1, "#4a3d5a"); box(c, x - k, y, 2, 1, "#8f78a8"); }
    const r = rng(4); for (let i = 0; i < 34; i++) { const y = top + 6 + r() * (h - top), k = (y - top) * 0.9 + 10, px = x + (r() * 2 - 1) * k; box(c, px, y, 3 + r() * 5, 1, r() > 0.5 ? "#6b5a80" : "#1a1422"); }
    ell(c, x, top, 16, 3, "#ffdf6b"); ell(c, x, top + 1, 13, 2, "#ff7a2e");
  },
  move(c, t, w, h, g, x, m) {
    const top = g - 44, q = (t % 6) / 6, up = q < 0.25 ? q / 0.25 : 1, gone = Math.max(0, (q - 0.78) / 0.22), y = top + 8 - 30 * (1 - (1 - up) ** 3) - gone * gone * 90;
    glow(c, x, top - 6, 46, "#ff7a2e", 0.85 + Math.sin(t * 5) * 0.12);
    for (const [k, s] of [[-0.55, 1], [0.12, 0], [0.62, 2]]) for (let i = 0; i < h - top; i++) { const v = Math.sin(i * 0.3 - t * 3 + s * 2), px = x + k * i + Math.sin(i * 0.22 + s) * 3; box(c, px, top + 2 + i, 3, 1, v > 0.5 ? "#fff0a6" : v > -0.3 ? "#ff9a35" : "#e2432b"); }
    for (let i = 0; i < 30; i++) { const e = (t * 0.45 + i / 30) % 1, a = (i * 2.4) % 6.3; box(c, x + Math.cos(a) * e * 46 + Math.sin(t * 2 + i) * 2, top - e * 62 + e * e * 26, e < 0.4 ? 2 : 1, e < 0.4 ? 2 : 1, e < 0.35 ? "#fff0a6" : e < 0.7 ? "#ff9a35" : "#c23a52"); }
    if (gone) for (let i = 1; i < 9; i++) box(c, x - 4 + ((i * 5) % 9), y + 12 + i * 5, 2, 4, i < 4 ? "#fff0a6" : "#ff9a35");
    glow(c, x + m * 3, y, 24, "#ffc63d", 0.8); coin(c, x + m * 3, y, 12, GOLD, t * 2.4, "mark");
    ell(c, x, top + 2, 13, 1, "#ff9a35"); ell(c, x - 60, g + 5, 18, 5, "#2b2334"); pal(c, x - 72, g + 2, 24, t);
  },
};

/* The deep: columns of coral stand for the coins, a line of bubbles joins them, a small submarine reads them. */
const reef: Scene = {
  still(c, w, h, g) {
    sky(c, w, h, ["#1b86d1", "#1660b5", "#173d92", "#1a2467", "#0d1238"]);
    for (let k = 0; k < 5; k++) for (let y = 0; y < g; y++) { if ((y + k) % 2) continue; const x = w * (0.1 + k * 0.22) - y * 0.45; c.globalAlpha = 0.16 * (1 - y / g); box(c, x, y, 9 + k * 2, 1, "#c9f3ff"); } c.globalAlpha = 1;
    hills(c, w, h, g, 18, "#142c70", 0.03); hills(c, w, h, g + 8, 8, "#e0b06b", 0.05, "#ffdf9c"); const r = rng(8); for (let i = 0; i < w / 5; i++) box(c, r() * w, g + 8 + r() * 14, 2, 1, "#b98343");
  },
  move(c, t, w, h, g, x, m) {
    const tips: number[][] = [], n = Math.ceil(w / 26);
    for (let i = 0; i < n; i++) { const X = 10 + i * 26, H = 18 + 24 * (0.5 + 0.5 * Math.sin(t * 0.5 + i * 1.3)), [a, b, d] = [["#ff6f91", "#ffb1c4", "#b53a6b"], ["#ff9b4a", "#ffd29a", "#b8552a"], ["#9d7bff", "#d5c5ff", "#5a3cb8"], ["#3fe0b8", "#b3ffe9", "#16867f"]][i % 4], y = g + 6 - H;
      box(c, X, y, 11, H, a); box(c, X, y, 3, H, b); box(c, X + 9, y, 2, H, d); ell(c, X + 5, y, 6, 3, b); for (let j = 6; j < H; j += 7) box(c, X + 4 + (j % 2), y + j, 3, 2, d); tips.push([X + 5, y - 9]); }
    for (let i = 1; i < tips.length; i++) line(c, tips[i - 1][0], tips[i - 1][1], tips[i][0], tips[i][1], "#eafcff"); tips.forEach(([a, b], i) => { box(c, a - 2, b - 2, 5, 5, "#eafcff"); box(c, a - 1, b - 1, 3, 3, i % 2 ? "#ffc63d" : "#3fe0b8"); });
    const sx = x + Math.sin(t * 0.35) * 26 + m * 4, sy = g - 68 + Math.sin(t * 1.2) * 3, dir = Math.cos(t * 0.35) > 0 ? 1 : -1;
    for (let i = 0; i < 40; i += 2) { c.globalAlpha = 0.22 * (1 - i / 40); box(c, sx + dir * (24 + i) - 1, sy - i * 0.25, 2, 3 + i * 0.6, "#fff6b0"); } c.globalAlpha = 1;
    ell(c, sx, sy + 2, 24, 12, "#a85a12"); ell(c, sx, sy, 24, 12, "#ffc63d"); ell(c, sx, sy - 5, 17, 4, "#ffe58a"); box(c, sx - 7, sy - 18, 14, 8, "#ffa52e"); box(c, sx + dir * 3, sy - 25, 2, 8, "#e0862a"); box(c, sx + dir * 3 + (dir > 0 ? 0 : -4), sy - 25, 6, 2, "#e0862a");
    ell(c, sx + dir * 3, sy, 10, 9, "#a85a12"); ell(c, sx + dir * 3, sy, 8, 7, "#58c8f5"); pal(c, sx + dir * 3 - 6, sy + 7, 13, 0, "#ffffff", "#1a2467"); 
    const p = Math.abs(Math.sin(t * 12)) * 7; box(c, sx - dir * 27 - 1, sy - p, 3, p * 2 + 1, "#e9eef8");
    for (let i = 0; i < 18; i++) { const q = (t * 0.22 + i / 18) % 1; box(c, (i * 61) % w + Math.sin(t * 2 + i) * 2, g - q * g, i % 3 ? 1 : 2, i % 3 ? 1 : 2, "#bfefff"); }
    for (let i = 0; i < 9; i++) { const X = w + 20 - ((t * 14 + i * 9) % (w + 60)), Y = g - 46 + ((i * 7) % 15) + Math.sin(t * 3 + i) * 1.5; box(c, X, Y, 5, 3, "#ff9b4a"); box(c, X + 5, Y - 1, 2, 5, "#ffd29a"); box(c, X + 1, Y + 1, 1, 1, "#40205a"); }
  },
};

/* Islands in the sky, one per wallet, each with its chest. Light goes from one to the next as they are added up. */
const isles: Scene = {
  still(c, w, h, g) { sky(c, w, h, ["#4a3aa8", "#8f55c4", "#f08aa8", "#ffc58a", "#8a4a86"]); stars(c, w, g * 0.35, w / 12, 6); const r = rng(5); for (let i = 0; i < w / 34; i++) cloud(c, r() * w, g + 10 + r() * 16, 1.6 + r(), "#d982b4", "#ffd7c9"); },
  move(c, t, w, h, g, x, m) {
    for (let i = 0; i < 5; i++) cloud(c, ((i * 97 + t * (3 + i)) % (w + 60)) - 30, 12 + ((i * 23) % 42), 0.8 + (i % 3) * 0.3, "#c77cc0", "#ffc9cf");
    const at = [[-104, -16, 0.7], [-52, -40, 0.85], [0, -12, 1.25], [62, -44, 0.85], [112, -20, 0.7]].map(([a, b, s], i) => [x + a + m * s * 5, g + b + Math.sin(t * 0.9 + i * 1.4) * 3, s]);
    for (let i = 1; i < 5; i++) { const [ax, ay] = at[i - 1], [bx, by] = at[i]; for (let k = 0; k <= 16; k++) { const q = k / 16, on = Math.abs(((t * 0.5) % 1) - q) < 0.09; box(c, ax + (bx - ax) * q, ay + (by - ay) * q + Math.sin(q * Math.PI) * 9 - 2, on ? 3 : 1, on ? 3 : 1, on ? "#fff0a6" : "#ffe6ef"); } }
    at.forEach(([X, Y, s], i) => { const W = 24 * s;
      for (let y = 0; y < 18 * s; y++) { const k = W * (1 - y / (18 * s)) ** 0.8; box(c, X - k, Y + 3 + y, k * 2, 1, y % 5 < 2 ? "#6b3f86" : "#7f4f96"); box(c, X - k, Y + 3 + y, k * 0.5, 1, "#a06cb0"); }
      ell(c, X, Y + 2, W, 4 * s, "#3fb27a"); ell(c, X, Y, W, 3 * s, "#8bea8f");
      const o = Math.max(0, Math.sin(t * 1.1 - i * 0.8)), b = 8 * s; box(c, X - b, Y - b * 1.1, b * 2, b * 1.1, "#8a4a2a"); box(c, X - b, Y - b * 1.1, b * 2, 2, "#ffc63d"); box(c, X - 1, Y - b * 0.9, 3, 4, "#ffc63d");
      if (o > 0.1) { glow(c, X, Y - b * 1.3, 18 * s, "#ffc63d", o); coin(c, X, Y - b * 1.3 - o * 13 * s, 6 * s, i === 2 ? GOLD : TINTS[i], t * 3 + i, i === 2 ? "mark" : KINDS[i]); }
      box(c, X - b, Y - b * 1.1 - 4 - o * 4, b * 2, 4, "#b5673a"); });
    pal(c, at[2][0] + 13, at[2][1], 20, t);
  },
};

/* A mill on a golden stream: every trade turns the wheel, and the basin fills until it is claimed. */
const mill: Scene = {
  still(c, w, h, g, x) {
    sky(c, w, h, ["#2b2a72", "#8b3f8f", "#f2705a", "#ffc05c", "#2f4a34"]); ell(c, x - 70, g - 26, 22, 22, "#ffd977"); ell(c, x - 70, g - 26, 19, 19, "#fff0b0");
    hills(c, w, h, g, 30, "#a8486e", 0.018); hills(c, w, h, g + 3, 16, "#6a3566", 0.031); box(c, 0, g, w, h - g, "#27503a"); box(c, 0, g, w, 3, "#7fd06a");
    box(c, x + 22, g - 46, 40, 46, "#e9d3b0"); box(c, x + 22, g - 46, 5, 46, "#fff0d4"); for (let i = 0; i < 24; i++) box(c, x + 18 + i, g - 47 - i, 48 - i * 2, 1, i % 4 < 2 ? "#c2434e" : "#9c2f45"); for (const k of [0, 22, 44]) box(c, x + 22, g - 46 + k, 40, 2, "#8a4a2a"); box(c, x + 40, g - 20, 11, 20, "#6b3a26"); box(c, x + 32, g - 37, 8, 9, "#ffe58a"); box(c, x + 48, g - 37, 8, 9, "#ffe58a");
    box(c, x - 72, g - 62, 76, 4, "#8a4a2a"); for (const k of [-66, -40, -14]) box(c, x + k, g - 58, 3, 58, "#6b3a26");
    box(c, x - 34, g, 60, 13, "#4a3d5a"); box(c, x - 31, g, 54, 10, "#2b2334");
  },
  move(c, t, w, h, g, x, m) {
    const a = t * 1.1, cx = x, cy = g - 24; for (let i = 0; i < 76; i++) box(c, x - 72 + i, g - 64, 1, 2, Math.sin(i * 0.5 - t * 7) > 0.2 ? "#fff0a6" : "#ffb52e"); box(c, 0, g - 64, Math.max(0, x - 72), 2, "#ffb52e");
    for (let i = 0; i < 46; i++) box(c, x + 4 + (i > 6 ? Math.sin(i) : 0), g - 62 + i, 3, 1, (i + Math.floor(t * 22)) % 7 < 2 ? "#fff0a6" : "#ffb52e");
    for (let k = 0; k < 8; k++) { const b = a + (k * Math.PI) / 4, X = cx + Math.cos(b) * 23, Y = cy + Math.sin(b) * 23, b2 = b + Math.PI / 4; line(c, cx, cy, X, Y, "#8a4a2a", 2); line(c, X, Y, cx + Math.cos(b2) * 23, cy + Math.sin(b2) * 23, "#b5673a", 3); box(c, X - 3, Y - 2, 7, 4, "#e09a58"); } ell(c, cx, cy, 4, 4, "#ffc63d");
    const full = (t % 8) / 8, top = g + 9 - full * 8; box(c, x - 31, top, 54, g + 10 - top, "#ffb52e"); for (let i = 0; i < 54; i += 2) box(c, x - 31 + i, top + (Math.sin(i * 0.6 + t * 5) > 0 ? 0 : -1), 2, 1, "#fff0a6");
    for (let i = 0; i < 10; i++) { const q = (t * 1.4 + i / 10) % 1; box(c, x + 6 + Math.cos(i * 2.4) * q * 12, g - 4 - Math.sin(q * Math.PI) * 9, 1, 2, "#fff0a6"); }
    const q = (t % 2) / 2; coin(c, x - 72 + q * 72, g - 69, 5, TINTS[Math.floor(t / 2) % 5], t * 4, KINDS[Math.floor(t / 2) % 5]);
    glow(c, x + 36, g - 32, 12, "#ffe58a", 0.7 + Math.sin(t * 3) * 0.1); pal(c, x - 58, g, 23, t); for (let i = 0; i < 4; i++) { const X = (i * 40 + t * 9 + m * 4) % (w + 20), Y = 12 + i * 6 + Math.sin(t + i) * 2, f = Math.sin(t * 7 + i) > 0 ? -1 : 1; box(c, X - 3, Y + f, 3, 1, "#ffe6d0"); box(c, X, Y, 1, 1, "#ffe6d0"); box(c, X + 1, Y + f, 3, 1, "#ffe6d0"); }
  },
};
export const SCENES = { grove, crater, reef, isles, mill };
export type SceneName = keyof typeof SCENES;
