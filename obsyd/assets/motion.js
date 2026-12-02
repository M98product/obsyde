/* Obsyd scroll motion: intro, page curtain, word reveals, line draws, clip reveals,
   staggered grids, hero scroll-out, sticky card stack, parallax, velocity marquee.
   Everything is skipped under prefers-reduced-motion. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} } };

  /* ---------- 1. Intro (first page of the visit) ---------- */
  const intro = $("#intro");
  if (intro && root.classList.contains("intro")) {
    if (RM) { root.classList.remove("intro"); ss.set("obsyd-intro", 1); }
    else {
      const bar = $(".in-bar i", intro), pct = $("#in-pct");
      let p = 0, ready = false;
      Promise.all([document.fonts ? document.fonts.ready : 0, new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r)))]).then(() => (ready = true));
      const t0 = performance.now();
      const tick = (t) => {
        const target = ready ? 100 : Math.min(88, (t - t0) / 14);
        p += (target - p) * 0.08 + (ready ? 0.6 : 0);
        p = Math.min(100, p);
        bar.style.setProperty("--p", (p / 100).toFixed(3)); pct.textContent = Math.round(p) + "%";
        if (p >= 100 && t - t0 > 1100) {
          intro.classList.add("out"); root.classList.remove("intro"); ss.set("obsyd-intro", 1);
          setTimeout(() => intro.remove(), 1000); return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      setTimeout(() => { if (root.classList.contains("intro")) { intro.classList.add("out"); root.classList.remove("intro"); ss.set("obsyd-intro", 1); } }, 4500);
    }
  } else if (intro) intro.remove();

  /* ---------- 2. Curtain between pages ---------- */
  const cur = $("#curtain");
  if (cur) {
    if (root.classList.contains("curtain")) {
      cur.classList.add("reveal");
      setTimeout(() => { cur.classList.remove("reveal"); root.classList.remove("curtain"); }, 700);
    }
    if (!RM) document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname) || (url.pathname === location.pathname && url.hash)) return;
      if (url.href === location.href) return;
      e.preventDefault();
      cur.classList.remove("reveal"); cur.classList.add("cover");
      ss.set("obsyd-curtain", 1);
      setTimeout(() => (location.href = url.href), 430);
    });
    addEventListener("pageshow", (e) => { if (e.persisted) { cur.classList.remove("cover", "reveal"); root.classList.remove("curtain"); } });
  }
  if (RM) return;

  /* ---------- 3. Headings: words rise from a mask, italic word gets a drawn underline ---------- */
  const splitWords = (el) => {
    let i = 0;
    const words = (txt) => txt.split(/(\s+)/).map((w) => (w.trim() ? `<span class="wm"><span class="wi" style="--wi:${i++}">${w.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span></span>` : w)).join("");
    const walk = (node) => [...node.childNodes].map((n) => (n.nodeType === 3 ? words(n.textContent) : n.nodeType === 1 ? `<${n.tagName.toLowerCase()}${n.className ? ` class="${n.className}"` : ""}>${walk(n)}</${n.tagName.toLowerCase()}>` : "")).join("");
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    el.innerHTML = walk(el);
    $$(".wm", el).forEach((w) => w.setAttribute("aria-hidden", "true"));
    el.classList.add("wsplit");
  };
  $$("main .h2, main .section-head h2, main .feat h3, main .cta-head .h2, .foot-top h5").forEach((h) => { if (!h.closest(".hero") && !h.hasAttribute("data-split") && !h.classList.contains("statement")) splitWords(h); });

  /* footer word: letters rise one by one */
  const fw = $(".foot-word");
  if (fw) { fw.innerHTML = [...fw.textContent].map((c, i) => `<span style="--li:${i}">${c}</span>`).join(""); fw.classList.add("lsplit"); }

  /* ---------- 4. Auto-tag elements for reveals ---------- */
  $$(".divider, .kicker").forEach((el) => el.classList.add("m-draw"));
  $$(".feat .viz, .head-art, .calc, main .section .code-card, .token-card > svg, .coin-wrap").forEach((el) => { if (!el.closest(".page-head") || el.classList.contains("head-art") || el.classList.contains("coin-wrap")) el.classList.add("m-clip"); });
  $$(".price-grid, .cta-grid, .road, .steps, .glossary, .zero, .touch, .tickers, .stats, .faq, .models, .wire, .arch-legend").forEach((g) => [...g.children].forEach((c, i) => { c.classList.add("m-item"); c.style.setProperty("--si", i); }));
  $$(".tcard, .dtable").forEach((t) => t.classList.add("m-rows"));
  $$("main .lead, main .section-head p, .feat p, .feat ul, .feat .num, .page-head .lede").forEach((el) => { if (!el.closest(".rv") && !el.classList.contains("fade-up")) el.classList.add("m-lift"); });

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in"); io.unobserve(e.target);
    if (e.target.classList.contains("wsplit")) setTimeout(() => e.target.classList.add("done"), 1400);
  }), { rootMargin: "0px 0px -8% 0px", threshold: 0.04 });
  $$(".wsplit, .lsplit, .m-draw, .m-clip, .m-item, .m-rows, .m-lift").forEach((el) => io.observe(el));

  /* ---------- 5. Scroll-linked motion ---------- */
  const hero = $(".hero"), heroWrap = hero && $(".wrap", hero), heroCards = hero && $(".hcards", hero), planet = $("#planet");
  const feats = $$(".feat");
  const par = $$("[data-speed], .head-art, .coin-wrap, .page-head .page-h1").map((el) => ({ el, s: +(el.dataset.speed || (el.classList.contains("page-h1") ? -0.08 : 0.12)) }));
  const mq = $(".marquee .tr");
  let mqX = 0, lastY = scrollY, vel = 0;
  if (mq) mq.style.animation = "none";
  const frame = () => {
    const y = scrollY, vh = innerHeight;
    vel += ((y - lastY) - vel) * 0.15; lastY = y;
    if (hero && y < vh * 1.2) {
      const k = Math.min(1, y / (vh * 0.8));
      heroWrap.style.transform = `translate3d(0,${(y * 0.35).toFixed(1)}px,0)`;
      heroWrap.style.opacity = (1 - k * 1.1).toFixed(3);
      heroWrap.style.filter = `blur(${(k * 6).toFixed(2)}px)`;
      if (heroCards) heroCards.style.transform = `translate3d(0,${(y * 0.18).toFixed(1)}px,0) scale(${(1 - k * 0.06).toFixed(3)})`;
      if (planet) planet.style.transform = `scale(${(1 + k * 0.12).toFixed(3)}) translateY(${(-y * 0.08).toFixed(1)}px)`;
    }
    feats.forEach((f, i) => {
      const n = feats[i + 1]; if (!n || innerWidth < 1080) { f.style.transform = ""; f.style.filter = ""; return; }
      const fr = f.getBoundingClientRect(), nr = n.getBoundingClientRect();
      const cov = Math.min(1, Math.max(0, (fr.bottom - nr.top) / fr.height));
      f.style.transform = `scale(${(1 - cov * 0.06).toFixed(4)})`;
      f.style.filter = `brightness(${(1 - cov * 0.45).toFixed(3)})`;
    });
    par.forEach(({ el, s }) => { const r = el.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return; el.style.translate = `0 ${((r.top + r.height / 2 - vh / 2) * s).toFixed(1)}px`; });
    if (mq) { mqX -= 0.6 + Math.min(14, Math.abs(vel) * 0.25); const w = mq.scrollWidth / 2; if (-mqX > w) mqX += w; mq.style.transform = `translate3d(${mqX.toFixed(1)}px,0,0) skewX(${Math.max(-8, Math.min(8, -vel * 0.12)).toFixed(2)}deg)`; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
