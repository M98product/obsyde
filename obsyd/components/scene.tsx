"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { GOLD, box, coin, type G } from "@/lib/pixels";
import { SCENES, type SceneName } from "@/lib/scenes";
import { sfx } from "@/lib/sound";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A scene in pixels, moving only while it is on the screen. The mouse moves it a little; a click throws coins. */
export function SceneCanvas({ k, ground = 0.6, at = 0.64 }: { k: SceneName; ground?: number; at?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, host = el.parentElement!, c = el.getContext("2d") as G, back = document.createElement("canvas"), scene = SCENES[k], still = calm();
    let w = 0, h = 0, g = 0, x = 0, id = 0, on = false, last = 0, m = 0, want = 0; const t0 = performance.now() - 2200; let fly: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
    const draw = (now: number) => {
      const t = (now - t0) / 1e3; m += (want - m) * 0.08; c.imageSmoothingEnabled = false; c.drawImage(back, 0, 0); scene.move(c, t, w, h, g, x, m);
      fly = fly.filter((f) => f.y < h + 10); for (const f of fly) { f.x += f.vx; f.y += f.vy; f.vy += 0.16; f.t += 0.3; coin(c, f.x, f.y, 4, GOLD, f.t, "star"); box(c, f.x - f.vx * 3, f.y - f.vy * 3, 1, 1, "#fff0a6"); }
    };
    const loop = (now: number) => { if (now - last > 31) { last = now; draw(now); } id = requestAnimationFrame(loop); };
    const run = () => { cancelAnimationFrame(id); if (on && !still && w) id = requestAnimationFrame(loop); };
    const size = new ResizeObserver(() => {
      const W = Math.ceil(host.clientWidth / 2), H = Math.ceil(host.clientHeight / 2); if (!W || !H || (W === w && H === h)) return;
      w = el.width = back.width = W; h = el.height = back.height = H; g = Math.round(h * (w < 240 && ground === 0.6 ? 0.5 : ground)); // on a phone the words take more room 
      x = Math.round(w * at); scene.still(back.getContext("2d")!, w, h, g, x); draw(performance.now()); run();
    }); size.observe(host);
    const eye = new IntersectionObserver(([e]) => { on = e.isIntersecting; run(); }); eye.observe(host);
    const over = (e: PointerEvent) => { const r = host.getBoundingClientRect(); want = ((e.clientX - r.left) / r.width) * 2 - 1; }, out = () => { want = 0; };
    const click = (e: MouseEvent) => { if (still || (e.target as Element).closest("a,button,input") || host.closest("[data-drag]")) return; const r = host.getBoundingClientRect(), X = (e.clientX - r.left) / 2, Y = (e.clientY - r.top) / 2; for (let i = 0; i < 9; i++) fly.push({ x: X, y: Y, vx: (Math.random() - 0.5) * 3.4, vy: -1.5 - Math.random() * 2.4, t: Math.random() * 6 }); sfx("coin"); };
    host.addEventListener("pointermove", over); host.addEventListener("pointerleave", out); host.addEventListener("click", click);
    return () => { cancelAnimationFrame(id); size.disconnect(); eye.disconnect(); host.removeEventListener("pointermove", over); host.removeEventListener("pointerleave", out); host.removeEventListener("click", click); };
  }, [k, ground, at]);
  return <canvas ref={ref} className="scene" aria-hidden="true" />;
}
/** The top of a page: its scene, with the title over it. */
export const Banner = ({ k, title, text, children }: { k: SceneName; title: string; text: string; children?: ReactNode }) => (
  <header className="banner"><SceneCanvas k={k} ground={0.86} at={0.76} /><div><h1>{title}</h1><p>{text}</p></div>{children && <div className="side">{children}</div>}</header>
);

/** A real coin in three dimensions: it turns by itself, and follows the hand that drags it. */
export function Coin3D({ src, name, size = 120 }: { src?: string | null; name: string; size?: number }) {
  const ref = useRef<HTMLSpanElement>(null), E = Math.max(6, Math.round(size * 0.09));
  useEffect(() => {
    const el = ref.current!, body = el.firstElementChild as HTMLElement; let a = -25, b = 8, v = 0, id = 0, from: number[] | null = null, last = performance.now(); const still = calm();
    const put = () => { body.style.transform = `rotateX(${b}deg) rotateY(${a}deg)`; };
    const step = (n: number) => { const d = Math.min(50, n - last) / 16; last = n; if (!from) { v += (0.7 - v) * 0.03 * d; a += v * d; b += (8 - b) * 0.05 * d; } put(); id = requestAnimationFrame(step); };
    const down = (e: PointerEvent) => { from = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); }, move = (e: PointerEvent) => { if (!from) return; v = (e.clientX - from[0]) * 0.7; a += v; b = Math.max(-50, Math.min(50, b - (e.clientY - from[1]) * 0.5)); from = [e.clientX, e.clientY]; put(); }, up = () => { from = null; };
    put(); if (!still) id = requestAnimationFrame(step); el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    return () => { cancelAnimationFrame(id); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
  }, []);
  const face = (back: boolean) => <span className="face" style={{ transform: `${back ? "rotateY(180deg) " : ""}translateZ(${E / 2 + 0.5}px)` }}>{src ? <img src={src} alt="" draggable={false} referrerPolicy="no-referrer" /> : <b style={{ fontSize: size * 0.4 }}>{name.slice(0, 1).toUpperCase()}</b>}</span>;
  return <span ref={ref} className="coin3d" style={{ width: size, height: size }} aria-hidden="true"><span className="turn">{Array.from({ length: E }, (_, i) => <i key={i} style={{ transform: `translateZ(${i - E / 2}px)` }} />)}{face(false)}{face(true)}</span></span>;
}
/** Leans a card towards the mouse. Spread on the element. */
export const tilt = {
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => { if (e.pointerType === "touch" || calm()) return; const s = e.currentTarget, r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; s.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 7}deg)`; s.style.setProperty("--mx", x * 100 + "%"); s.style.setProperty("--my", y * 100 + "%"); },
  onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; },
};
