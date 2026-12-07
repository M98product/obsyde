"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Éléments qui apparaissent en glissant vers le haut quand on descend (comme sur nereofi.com). */
const REVEAL = [
  ".how > div",
  ".flow-head",
  ".c-card",
  ".flow-wrap > .panel",
  ".section-h",
  "#board .tabs",
  "#board .board-title",
  "table.rows tbody tr",
  "table.trades tbody tr",
  ".trader-head",
  ".coin-layout > div > *",
  ".coin-layout > aside > *",
  ".create-grid > .panel",
  ".create-grid > aside > *",
  ".stat-grid > *",
  ".rewards-box",
  ".grid > *",
  ".hero-facts",
  ".faq-head",
  ".faq-sec h2",
  ".faq-item",
  ".faq-cta",
  ".hero-corner",
].join(",");

/** Type d'animation selon l'élément. */
function variant(el: HTMLElement): string {
  if (el.matches(".section-h, .flow-head, .trader-head, #board .board-title")) return "blur";
  if (el.matches(".c-card, .stat-grid > *, .grid > *")) return "zoom";
  if (el.matches("tr")) return "row";
  if (el.matches(".hero-corner, .create-grid > aside > *, .coin-layout > aside > *")) return "right";
  if (el.matches(".flow-wrap > .panel")) return "draw";
  return "up";
}

export default function ScrollFX() {
  const path = usePathname();

  // apparition au scroll
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );
    const tag = () => {
      document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (el.dataset.reveal) return;
        const v = variant(el);
        el.dataset.reveal = v;
        // petit décalage entre éléments voisins
        const i = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
        el.style.setProperty("--d", v === "row" ? `${Math.min(i, 10) * 45}ms` : `${Math.min(i, 6) * 90}ms`);
        if (v === "zoom") el.style.setProperty("--rot", `${i % 2 ? 1.2 : -1.2}deg`);
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.9) el.classList.add("in");
        else io.observe(el);
      });
    };
    tag();
    const mo = new MutationObserver(tag);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [path]);

  // parallaxe des cœurs et du titre du hero
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>(".hero");
    if (!hero) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = hero.offsetHeight || 1;
      const p = Math.min(1.2, Math.max(0, window.scrollY / h));
      hero.style.setProperty("--s", p.toFixed(4));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [path]);

  // barre de progression du scroll
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".scroll-progress");
    if (!bar) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [path]);

  return <div className="scroll-progress" aria-hidden />;
}
