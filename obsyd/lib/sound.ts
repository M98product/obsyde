"use client";
// Small sounds, made on the spot. Off until the visitor turns them on.
let ctx: AudioContext | null = null; const KEY = "obsyd.sound";
export const soundOn = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export const setSound = (v: boolean) => { try { localStorage.setItem(KEY, v ? "1" : "0"); } catch {} };
const TUNES = { tap: [[520, 0, 0.05]], coin: [[988, 0, 0.07], [1319, 0.07, 0.16]], live: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.3]] } as const;
export function sfx(k: keyof typeof TUNES) {
  if (!soundOn()) return; try { ctx ??= new AudioContext(); const t = ctx.currentTime; for (const [f, at, len] of TUNES[k]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = f; g.gain.setValueAtTime(0.035, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(g).connect(ctx.destination); o.start(t + at); o.stop(t + at + len); } } catch {}
}
