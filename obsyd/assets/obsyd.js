/* Obsyd front-end: motion, sandbox, tables, calculator, docs. No dependencies. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const C = window.OBSYD || {};
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = (v, d = 2) => (v == null || isNaN(v) ? "n/a" : "$" + Number(v).toFixed(d));
  const css = (n, f) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f;
  const hexA = (hex, a) => { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const onVisible = (el, fn, th = 0) => { if (!el) return; const o = new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting)), { threshold: th }); o.observe(el); };

  /* ---------- config links + CA ---------- */
  $$("[data-link]").forEach((a) => { const v = C[a.dataset.link]; if (v && v !== "#") a.href = v; });
  $$("[data-ca]").forEach((box) => {
    if (C.ca) $("[data-ca-text]", box).textContent = C.ca.length > 16 ? C.ca.slice(0, 6) + "…" + C.ca.slice(-4) : C.ca;
    const b = $("[data-copy-ca]", box);
    b.addEventListener("click", async () => {
      if (!C.ca) { b.title = "Soon"; b.classList.add("done"); setTimeout(() => b.classList.remove("done"), 900); return; }
      try { await navigator.clipboard.writeText(C.ca); b.classList.add("done"); } catch {}
      setTimeout(() => b.classList.remove("done"), 1200);
    });
  });

  /* ---------- theme / menu / header ---------- */
  $$("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    const go = () => { document.documentElement.dataset.theme = t; try { localStorage.setItem("obsyd-theme", t); } catch {} };
    document.startViewTransition && !RM ? document.startViewTransition(go) : go();
  }));
  const mb = $("#menu-btn"), nl = $("#nav-links");
  if (mb && nl) {
    const close = () => { nl.classList.remove("open"); mb.setAttribute("aria-expanded", false); document.body.style.overflow = ""; };
    mb.addEventListener("click", () => { const o = nl.classList.toggle("open"); mb.setAttribute("aria-expanded", o); document.body.style.overflow = o ? "hidden" : ""; });
    $$("a", nl).forEach((a) => a.addEventListener("click", close));
    addEventListener("keydown", (e) => e.key === "Escape" && close());
  }
  const hdr = $("#hdr"), sp = $("#scroll-progress");
  const onScroll = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    hdr && hdr.classList.toggle("scrolled", y > 8);
    sp && sp.style.setProperty("--p", h > 0 ? Math.min(1, y / h).toFixed(4) : 0);
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ---------- split headings into letters ---------- */
  $$("[data-split]").forEach((h) => {
    let i = 0;
    const wrapText = (txt) => txt.split(/(\s+)/).map((w) => (w.trim() ? `<span class="wd">${[...w].map((c) => `<span class="ch" style="--i:${i++}">${esc(c)}</span>`).join("")}</span>` : " ")).join("");
    const walk = (node) => [...node.childNodes].map((n) => (n.nodeType === 3 ? wrapText(n.textContent) : `<${n.tagName.toLowerCase()}>${walk(n)}</${n.tagName.toLowerCase()}>`)).join("");
    h.setAttribute("aria-label", h.textContent.replace(/\s+/g, " ").trim());
    h.innerHTML = walk(h);
    $$(".wd", h).forEach((w) => w.setAttribute("aria-hidden", "true"));
  });

  /* ---------- count up ---------- */
  const countTo = (el, to, fmt = (v) => Math.round(v), dur = 1100) => {
    if (!el) return; const from = parseFloat(el.dataset.v || 0) || 0; el.dataset.v = to;
    if (RM) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  /* ---------- reveal ---------- */
  $$("main > .section > .wrap > :not(.rv):not(.page-head *)").forEach((el, i) => { if (!el.querySelector(".rv") && !el.classList.contains("fade-up")) { el.classList.add("rv"); el.style.setProperty("--d", ((i % 3) * 0.06).toFixed(2) + "s"); } });
  const io = "IntersectionObserver" in window && !RM ? new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in"); io.unobserve(e.target);
    $$("[data-count]", e.target).concat(e.target.matches("[data-count]") ? [e.target] : []).forEach((c) => countTo(c, +c.dataset.count, (v) => Math.round(v) + (c.dataset.suffix || "")));
  }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }) : null;
  $$(".rv, .draw").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));
  if (!io) $$("[data-count]").forEach((c) => (c.textContent = c.dataset.count + (c.dataset.suffix || "")));

  /* ---------- statements: words light up with scroll ---------- */
  $$("[data-words]").forEach((p) => {
    const parts = [];
    p.childNodes.forEach((n) => {
      const cls = n.nodeType === 3 ? "" : n.className || "";
      n.textContent.split(/(\s+)/).forEach((t) => parts.push(t.trim() ? `<span class="w ${cls}">${esc(t)}</span>` : t));
    });
    p.innerHTML = parts.join("");
    const ws = $$(".w", p);
    const upd = () => {
      const r = p.getBoundingClientRect();
      const prog = RM ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.88 - r.top) / (innerHeight * 0.45 + r.height * 0.5)));
      const n = Math.round(prog * ws.length);
      ws.forEach((w, i) => w.classList.toggle("on", i < n));
    };
    addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
  });

  /* ---------- pointer: glow, spotlight, magnetic, tilt ---------- */
  if (fine && !RM) {
    const glow = $(".cursor-glow");
    addEventListener("pointermove", (e) => {
      document.body.classList.add("has-mouse");
      if (glow) { glow.style.setProperty("--cx", e.clientX + "px"); glow.style.setProperty("--cy", e.clientY + "px"); }
      const c = e.target.closest && e.target.closest(".card,.cta,.feat,.pc,.step");
      if (c) { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }
    }, { passive: true });
    $$(".magnetic").forEach((b) => {
      b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1)}px)`; });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
    $$(".tilt").forEach((t) => {
      t.addEventListener("pointermove", (e) => { const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; t.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-4px)`; });
      t.addEventListener("pointerleave", () => (t.style.transform = ""));
    });
  }

  /* ---------- code tabs, typed lines, copy ---------- */
  const typeIn = (pre) => {
    if (!pre.dataset.split) { pre.innerHTML = pre.innerHTML.split("\n").map((l) => `<span class="tl">${l || " "}</span>`).join(""); pre.dataset.split = 1; }
    const ls = $$(".tl", pre); ls.forEach((l) => l.classList.remove("v"));
    if (RM) { ls.forEach((l) => l.classList.add("v")); return; }
    ls.forEach((l, i) => setTimeout(() => l.classList.add("v"), 65 * i));
  };
  $$("[data-tabs]").forEach((g) => {
    const key = g.dataset.tabs;
    g.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      $$("button", g).forEach((x) => x.classList.toggle("on", x === b));
      $$(`[data-pane^="${key}:"]`).forEach((p) => { p.hidden = p.dataset.pane !== `${key}:${b.dataset.t}`; if (!p.hidden && p.classList.contains("typed")) typeIn(p); });
    });
  });
  $$("pre.typed").forEach((pre) => { if (pre.hidden) return; if (RM || !("IntersectionObserver" in window)) return typeIn(pre); const o = new IntersectionObserver((es) => { if (es[0].isIntersecting) { o.disconnect(); typeIn(pre); } }, { threshold: 0.3 }); o.observe(pre); });
  const copyBtn = async (b, txt) => { try { await navigator.clipboard.writeText(txt); b.textContent = "Copied"; } catch { b.textContent = "Select it"; } setTimeout(() => (b.textContent = "Copy"), 1400); };
  $$("[data-copy-active]").forEach((b) => b.addEventListener("click", () => {
    const p = $$(`[data-pane^="${b.dataset.copyActive}:"]`).find((x) => !x.hidden);
    copyBtn(b, p ? p.innerText.split("\n").filter((l) => !/^\s*(#|←)/.test(l)).join("\n").trim() : "");
  }));
  $$("[data-copy-pre]").forEach((b) => b.addEventListener("click", () => { const p = b.closest(".code-card").querySelector("pre"); copyBtn(b, p.innerText.split("\n").filter((l) => !/^\s*(#|←)/.test(l)).join("\n").trim()); }));

  /* ================= HOME ================= */
  /* Planet: a dotted sphere rising from the bottom, 46 cloud nodes, job arcs flying between them */
  const cv = $("#planet");
  if (cv) {
    const ctx = cv.getContext("2d");
    let W, H, R, cx, cy, dpr = Math.min(1.75, devicePixelRatio || 1), vis = true, t = 0, mx = 0, my = 0;
    const tilt = -0.42;
    const dots = [];
    for (let la = -84; la <= 84; la += 5) { const n = Math.max(6, Math.round(72 * Math.cos((la * Math.PI) / 180))); for (let k = 0; k < n; k++) dots.push([(la * Math.PI) / 180, (k / n) * Math.PI * 2]); }
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const nodes = Array.from({ length: 46 }, () => [Math.asin(rnd() * 1.6 - 0.6), rnd() * Math.PI * 2]);
    const arcs = [];
    const proj = (la, lo, rot) => {
      let x = Math.cos(la) * Math.sin(lo + rot), y = Math.sin(la), z = Math.cos(la) * Math.cos(lo + rot);
      const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
      return [cx + x * R, cy - y2 * R, z2];
    };
    const size = () => {
      const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = Math.max(W * 0.72, 620); cx = W / 2; cy = H * (W < 700 ? 0.86 : 0.6) + R;
    };
    const draw = () => {
      requestAnimationFrame(draw);
      if (!vis) return;
      t += RM ? 0 : 1;
      const ac = css("--accent", "#8fd9ef"), light = document.documentElement.dataset.theme === "light";
      const rot = t * 0.0011 + mx * 0.15;
      ctx.clearRect(0, 0, W, H);
      const ccy = cy + my * 14;
      // body
      const g = ctx.createRadialGradient(cx, ccy - R * 0.92, R * 0.1, cx, ccy, R);
      g.addColorStop(0, light ? "#dcd7cb" : "#2a2e33"); g.addColorStop(0.35, light ? "#e6e1d6" : "#15181b"); g.addColorStop(1, light ? "#efebe2" : "#08090b");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, ccy, R, 0, Math.PI * 2); ctx.fill();
      // rim
      ctx.save(); ctx.shadowColor = ac; ctx.shadowBlur = 40; ctx.strokeStyle = hexA(ac, 0.55); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, ccy, R, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); ctx.restore();
      const atm = ctx.createRadialGradient(cx, ccy, R * 0.98, cx, ccy, R * 1.12);
      atm.addColorStop(0, hexA(ac, 0.18)); atm.addColorStop(1, hexA(ac, 0));
      ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, ccy, R * 1.12, 0, Math.PI * 2); ctx.fill();
      // dots
      const save = cy; cy = ccy;
      for (const [la, lo] of dots) {
        const [x, y, z] = proj(la, lo, rot); if (z <= 0.02 || y > H + 4 || y < 0) continue;
        ctx.fillStyle = light ? `rgba(16,19,22,${0.08 + z * 0.22})` : `rgba(243,241,236,${0.05 + z * 0.26})`;
        const s = 0.6 + z * 1.1; ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
      // nodes
      const P = nodes.map(([la, lo]) => proj(la, lo, rot));
      P.forEach(([x, y, z], i) => {
        if (z <= 0.05 || y > H) return;
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.05 + i);
        ctx.fillStyle = hexA(ac, 0.15 * z); ctx.beginPath(); ctx.arc(x, y, 6 + pulse * 6 * z, 0, 7); ctx.fill();
        ctx.fillStyle = hexA(ac, 0.6 + 0.4 * z); ctx.beginPath(); ctx.arc(x, y, 1.6 + z * 1.6, 0, 7); ctx.fill();
      });
      // arcs
      if (!RM && t % 26 === 0) { const vis2 = P.map((p, i) => [p, i]).filter(([p]) => p[2] > 0.25 && p[1] < H - 10); if (vis2.length > 2) { const a = vis2[Math.floor(Math.random() * vis2.length)][1]; let b = a; while (b === a) b = vis2[Math.floor(Math.random() * vis2.length)][1]; arcs.push({ a, b, k: 0 }); } }
      for (let i = arcs.length - 1; i >= 0; i--) {
        const A = arcs[i]; A.k += 0.012; if (A.k > 1.4) { arcs.splice(i, 1); continue; }
        const [x1, y1, z1] = P[A.a], [x2, y2, z2] = P[A.b]; if (z1 < 0 || z2 < 0) continue;
        const mxp = (x1 + x2) / 2, myp = Math.min(y1, y2) - Math.hypot(x2 - x1, y2 - y1) * 0.28;
        const head = Math.min(1, A.k), tail = Math.max(0, A.k - 0.4);
        ctx.strokeStyle = hexA(ac, 0.7 * (1 - Math.max(0, A.k - 1) / 0.4)); ctx.lineWidth = 1.2; ctx.beginPath();
        for (let s = tail; s <= head; s += 0.02) { const u = 1 - s, x = u * u * x1 + 2 * u * s * mxp + s * s * x2, y = u * u * y1 + 2 * u * s * myp + s * s * y2; s === tail ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
        if (A.k <= 1) { const u = 1 - head, x = u * u * x1 + 2 * u * head * mxp + head * head * x2, y = u * u * y1 + 2 * u * head * myp + head * head * y2; ctx.fillStyle = "#fff"; ctx.shadowColor = ac; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
      }
      cy = save;
    };
    size(); addEventListener("resize", size); onVisible(cv, (v) => (vis = v)); draw();
    /* parallax for planet + floating shapes */
    const shapes = $$(".shape");
    let tx = 0, ty = 0;
    if (fine && !RM) addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
    const par = () => {
      mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
      const sy = Math.min(scrollY, innerHeight);
      shapes.forEach((s) => { const d = +s.dataset.depth || 20; s.style.setProperty("--px", (mx * d * 1.6).toFixed(1) + "px"); s.style.setProperty("--py", (my * d * 1.6 - sy * d * 0.012).toFixed(1) + "px"); });
      requestAnimationFrame(par);
    };
    if (!RM) par();
  }

  /* Hero cards: cycle sample jobs */
  const hc1 = $("#hc1"), hc2 = $("#hc2");
  if (hc1 && C.sampleOffers) {
    const OFF = C.sampleOffers(), list = ["H100", "A100 80GB", "L40S", "H200", "RTX 4090", "B200"];
    let k = 0;
    const show = () => {
      const g = C.gpus.find((x) => x.label === list[k % list.length]); k++;
      const offs = OFF.filter((o) => o.gpu === g.label).sort((a, b) => a.hourly_usd - b.hourly_usd);
      const best = offs[0], rate = best.hourly_usd * (1 + C.margin), saved = Math.max(0, Math.round((1 - rate / g.median) * 100));
      const b1 = $("[data-hc=body]", hc1), b2 = $("[data-hc2=body]", hc2);
      b1.classList.add("out"); b2.classList.add("out");
      setTimeout(() => {
        $("[data-hc=tag]", hc1).textContent = g.label;
        $("[data-hc=big]", hc1).innerHTML = `${usd(rate)}<b>/h</b>`;
        $("[data-hc=p]", hc1).textContent = `${best.cloud} · ${saved}% under the median · receipt written.`;
        const top = offs.slice(0, 3), max = top[top.length - 1].hourly_usd * 1.15;
        $("[data-hc2=bars]", hc2).innerHTML = top.map((o) => `<div><span>${esc(o.cloud)}</span><i style="width:${Math.round((o.hourly_usd / max) * 110)}px"></i><span>${usd(o.hourly_usd)}</span></div>`).join("");
        $("[data-hc2=foot]", hc2).textContent = `${g.label} · ${g.providers} clouds`;
        b1.classList.remove("out"); b2.classList.remove("out");
      }, RM ? 0 : 350);
    };
    show(); if (!RM) setInterval(show, 3400);
  }

  /* Marquee + tickers */
  const mq = $("#mq");
  if (mq) { const h = C.clouds.map((c) => `<span>${esc(c)}</span>`).join(""); mq.innerHTML = h + h; }
  const tk = $("#tickers");
  if (tk) tk.innerHTML = C.gpus.slice(0, 8).map((g) => `<span><b>${esc(g.label)}</b> from ${usd(g.min)}/h</span>`).join("");

  /* Route ring + receipts diagrams */
  const ring = $("#route-ring");
  if (ring) {
    const ox = 300, oy = 130, rx = 110, ry = 105; let html = "";
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 - Math.PI / 2, x = ox + Math.cos(a) * rx, y = oy + Math.sin(a) * ry, win = i === 29;
      html += `<path class="${win ? "svg-line flow-dash" : "svg-dim"}" d="M90 130 Q ${(90 + x) / 2} ${130 + (y - 130) * 0.2} ${x.toFixed(1)} ${y.toFixed(1)}" opacity="${win ? 1 : 0.32}"/>`;
      html += `<rect x="${(x - 4).toFixed(1)}" y="${(y - 4).toFixed(1)}" width="8" height="8" rx="2" class="${win ? "svg-box" : "svg-box-dim"}"><animate attributeName="opacity" values="1;.35;1" dur="${(2 + (i % 5) * 0.4).toFixed(1)}s" begin="${(i * 0.07).toFixed(2)}s" repeatCount="indefinite"/></rect>`;
      if (win) html += `<text class="svg-ta" x="${(x + 10).toFixed(1)}" y="${(y + 4).toFixed(1)}">cheapest fit</text>`;
    }
    ring.innerHTML = html;
  }
  const rc = $("#rcpt");
  if (rc) {
    const items = [["job_7c1e", "A100 · 0.4h", "0x3a9f…e1"], ["job_8f2a", "H100 · 2.0h", "0x91b0…4c"], ["job_9d04", "L40S · 1.1h", "0xc27e…08"]];
    rc.innerHTML = items.map((it, i) => {
      const x = 22 + i * 140, hl = i === 1;
      return `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="4s" begin="${i * 0.6}s" repeatCount="indefinite"/><rect class="${hl ? "svg-box" : "svg-box-dim"}" x="${x}" y="64" width="118" height="126" rx="8"/>
        <text class="${hl ? "svg-ta" : "svg-t"}" x="${x + 12}" y="88">${it[0]}</text><path class="svg-dim" d="M${x + 12} 98h94"/>
        <text class="svg-tp" x="${x + 12}" y="118">${it[1]}</text><text class="svg-t" x="${x + 12}" y="140">paid · x402</text>
        <text class="svg-t" x="${x + 12}" y="160">out ${it[2]}</text><text class="svg-t" x="${x + 12}" y="178">block #${48213 + i * 7}</text></g>
        ${i < 2 ? `<path class="svg-line flow-dash" d="M${x + 118} 127h22"/>` : ""}`;
    }).join("") + `<text class="svg-t" x="220" y="226" text-anchor="middle">each receipt points to its payment and output hash</text>`;
  }


  /* ================= HOME: TECHNICAL SECTIONS ================= */
  /* status strip */
  const ss = $("#ss");
  if (ss) {
    const h = C.gpus.find((g) => g.label === "H100"), cheapest = C.gpus.slice().sort((a, b) => a.min - b.min)[0];
    const maxSp = C.gpus.reduce((m, g) => Math.max(m, g.max / g.min), 0);
    const items = [
      `<span><i></i><b>46/46</b> clouds reachable</span>`, `<span><b>${C.gpus.length}</b> GPU types indexed</span>`,
      `<span>H100 from <b>${usd(h.min)}/h</b> <em class="dn">▼ 3.1%</em></span>`, `<span>cheapest GPU <b>${esc(cheapest.label)} ${usd(cheapest.min)}/h</b></span>`,
      `<span>widest spread <b>${maxSp.toFixed(1)}×</b></span>`, `<span>median boot <b>3 min</b></span>`, `<span>quote in <b>&lt; 200 ms</b></span>`,
      `<span>margin <b>+10%</b></span>`, `<span>last receipt <b>block #48220</b></span>`, `<span>emissions <b>0%</b></span>`, `<span>week <b>2026-W48</b> · sample data</span>`,
    ].join("");
    ss.innerHTML = items + items;
  }
  /* live index table */
  const ixRows = $("#ix-rows");
  if (ixRows) {
    const lo = Math.log(0.1), hi = Math.log(12), X = (v) => ((Math.log(v) - lo) / (hi - lo)) * 100;
    const series = (g, i) => { let s = 9 + i * 7, v = g.median * 1.04; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); return Array.from({ length: 14 }, () => (v = v * (0.985 + r() * 0.025))); };
    let f = "all";
    const draw = () => {
      const rows = C.gpus.filter((g) => f === "all" || (C.groups[f] || []).includes(g.label));
      ixRows.innerHTML = rows.map((g, i) => {
        const s = series(g, C.gpus.indexOf(g)), mn = Math.min(...s), mx = Math.max(...s);
        const pts = s.map((v, k) => `${(k / 13) * 110},${(26 - ((v - mn) / (mx - mn || 1)) * 22).toFixed(1)}`).join(" ");
        const ch = ((s[13] - s[0]) / s[0]) * 100, ob = g.min * (1 + C.margin);
        return `<tr><td data-l="GPU"><b>${esc(g.label)}</b><div class="sub">${esc(g.gpu)}</div></td><td class="r mono" data-l="VRAM">${g.vram} GB</td>
          <td data-l="Range"><div class="rng"><div class="tr"></div><div class="bar" style="left:${X(g.min)}%;width:${X(g.max) - X(g.min)}%"></div><div class="med" style="left:${X(g.median)}%"></div><div class="ob" style="left:${X(ob)}%"></div></div></td>
          <td class="r mono" data-l="Lowest">${usd(g.min)}</td><td class="r mono" data-l="Median">${usd(g.median)}</td><td class="r price" data-l="Obsyd">${usd(ob, 3)}</td>
          <td class="r mono" data-l="Spread">${(g.max / g.min).toFixed(1)}×</td>
          <td data-l="7 days"><svg class="spark" viewBox="0 0 110 28"><polygon class="area" points="0,28 ${pts} 110,28"/><polyline points="${pts}"/></svg><span class="chg ${ch > 0 ? "up" : "dn"}">${ch > 0 ? "▲" : "▼"} ${Math.abs(ch).toFixed(1)}%</span></td>
          <td class="r mono" data-l="Clouds">${g.providers}</td></tr>`;
      }).join("");
      $("#ix-count").textContent = `${rows.length} of ${C.gpus.length} GPU types · bar = lowest→highest, white tick = median, ring = Obsyd`;
    };
    $("#ix-seg").addEventListener("click", (e) => { const bt = e.target.closest("button"); if (!bt) return; f = bt.dataset.f; $$("#ix-seg button").forEach((x) => x.classList.toggle("on", x === bt)); draw(); });
    draw();
    C.get && C.get("/api/v1/gpus").then((d) => {
      if (d.source !== "live" || !d.gpus || !d.gpus.length) return;
      C.gpus = d.gpus.map((g) => ({ label: g.label, gpu: g.gpu || g.label, vram: g.vram || 0, min: g.min, median: g.median, max: g.max, providers: g.providers, offers: g.offers }));
      $("#ix-note").textContent = "live · USD / GPU · hour"; draw();
    }).catch(() => {});
  }
  /* routing score */
  const scRows = $("#sc-rows");
  if (scRows) {
    const O = C.scoreOffers;
    scRows.innerHTML = O.map((o, i) => `<div class="sc-row" id="sr${i}"><span class="rk"></span><span class="cl">${esc(o.cloud)}</span><span class="nm">${usd(o.p)}</span><span class="nm b">${o.boot}m</span><span class="nm u">${Math.round(o.up * 100)}%</span><span style="display:flex;align-items:center"><span class="sb" style="flex:1"><i class="t1"></i><i class="t2"></i><i class="t3"></i><i class="t4"></i></span><span class="sv"></span></span></div>`).join("");
    const calc = () => {
      const l = +$("#w-l").value, m = +$("#w-m").value, n = +$("#w-n").value, reg = $("#w-r").value;
      $("#v-l").textContent = l.toFixed(2); $("#v-m").textContent = m.toFixed(1); $("#v-n").textContent = n.toFixed(2);
      const sc = O.map((o, i) => { const parts = [o.p * (1 + C.margin), l * o.boot, m * (1 - o.up), n * (o.reg.includes(reg) ? 0 : 1)]; return { i, parts, s: parts.reduce((a, b) => a + b, 0) }; });
      const mx = Math.max(...sc.map((x) => x.s));
      sc.slice().sort((a, b) => a.s - b.s).forEach((x, rank) => {
        const el = $("#sr" + x.i); el.style.top = rank * 46 + "px"; el.classList.toggle("win", rank === 0);
        el.querySelector(".rk").textContent = "#" + (rank + 1);
        $$(".sb i", el).forEach((b, k) => (b.style.width = (x.parts[k] / mx) * 100 + "%"));
        el.querySelector(".sv").textContent = x.s.toFixed(2);
      });
    };
    ["#w-l", "#w-m", "#w-n", "#w-r"].forEach((s) => $(s).addEventListener("input", calc)); calc();
  }
  /* architecture: adapters + travelling packet */
  const archSvg = $("#arch-svg");
  if (archSvg) {
    const ad = $("#adapters"); let h = "";
    for (let i = 0; i < 46; i++) { const c = i % 4, r = Math.floor(i / 4); h += `<rect class="ad" id="ad${i}" x="${800 + c * 36}" y="${98 + r * 31}" width="26" height="22" rx="4"/>`; }
    ad.innerHTML = h;
    const paths = $$(".edges path", archSvg), pkt = $("#pkt"), nodes = $$(".node", archSvg);
    const seq = [[0, 0, 1], [1, 1, 2], [2, 2, 3], [3, 3, 4], [4, 4, 5], [5, 5, 6], [6, 6, 7], [7, 7, 0]];
    let step = 0, k = 0, last = performance.now(), visA = false;
    onVisible(archSvg, (v) => (visA = v));
    const tick = (now) => {
      requestAnimationFrame(tick); if (!visA || RM) return;
      const dt = Math.min(50, now - last); last = now; k += dt / (step === 7 ? 1500 : 700);
      if (k >= 1) { k = 0; step = (step + 1) % seq.length; }
      const [pi, from, to] = seq[step], P = paths[pi], L = P.getTotalLength(), pt = P.getPointAtLength(L * k);
      pkt.setAttribute("cx", pt.x); pkt.setAttribute("cy", pt.y);
      nodes.forEach((n) => n.classList.toggle("on", +n.dataset.n === (k > 0.9 ? to : from)));
      if (step === 3 || step === 4) { const lit = Math.floor((step === 3 ? k : 1) * 46); for (let i = 0; i < 46; i++) $("#ad" + i).classList.toggle("on", step === 4 ? i === 29 : i < lit && i % 3 === 0); }
      else if (step === 5) for (let i = 0; i < 46; i++) $("#ad" + i).classList.remove("on");
    };
    requestAnimationFrame(tick);
  }
  /* receipt anatomy */
  const anat = $("#anat");
  if (anat) {
    let auto = true, ki = 0; const keys = ["pay", "run", "out", "rec"];
    const set = (k) => { $$("button", anat).forEach((b) => b.classList.toggle("on", b.dataset.k === k)); $$("#rjson span").forEach((s) => s.classList.toggle("on", s.dataset.g === k)); };
    anat.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; auto = false; set(b.dataset.k); });
    set("pay"); if (!RM) setInterval(() => { if (auto) set(keys[(ki = (ki + 1) % 4)]); }, 2600);
  }
  /* models */
  const mg = $("#models-grid");
  if (mg) mg.innerHTML = C.models.map((m, i) => `<div class="mcard"><span class="ct">${esc(m.cat)}</span><span class="mn">${esc(m.name)}</span><div class="pr">${esc(m.price)}<small>/ ${esc(m.unit)}</small></div><div class="mt"><span>${esc(m.gpu)}</span><span>p50 ${esc(m.p50)}</span></div></div>`).join("");

  /* ================= SANDBOX ================= */
  const sel = $("#sb-gpu");
  if (sel) {
    const OFF = C.sampleOffers();
    sel.innerHTML = C.gpus.map((g) => `<option value="${esc(g.label)}"${g.label === "H100" ? " selected" : ""}>${esc(g.label)}</option>`).join("");
    const cells = $("#sb-cells"); cells.innerHTML = "<i></i>".repeat(46);
    const cl = $$("i", cells);
    const hIn = $("#sb-h"), hv = $("#sb-hv"), ticket = $("#sb-ticket");
    const budget = () => { const g = C.gpus.find((x) => x.label === sel.value); return Math.ceil(g.median * hIn.value * (1 + C.margin) * 1.25); };
    const upTicket = () => { hv.textContent = hIn.value + "h"; ticket.textContent = `1× ${sel.value} for ${hIn.value} hour${hIn.value > 1 ? "s" : ""}, budget $${budget()}`; };
    sel.addEventListener("change", upTicket); hIn.addEventListener("input", upTicket); upTicket();

    const sc = $("#sb-canvas"), sx = sc.getContext("2d");
    let SW, SH, st = 0, seen = new Set(), win = -1, running = false, sVis = false, flies = [];
    const sSize = () => { const r = sc.getBoundingClientRect(); SW = r.width; SH = r.height; const d = Math.min(1.75, devicePixelRatio || 1); sc.width = SW * d; sc.height = SH * d; sx.setTransform(d, 0, 0, d, 0, 0); };
    const node = (i) => { const a = (i / 46) * Math.PI * 2 - Math.PI / 2 + st * 0.0015; return [SW / 2 + Math.cos(a) * SW * 0.37, SH / 2 - 8 + Math.sin(a) * SH * 0.35]; };
    const sDraw = () => {
      requestAnimationFrame(sDraw); if (!sVis) return;
      st++; const ac = "#8fd9ef"; sx.clearRect(0, 0, SW, SH);
      for (let k = 0; k < 30; k++) { sx.strokeStyle = hexA(ac, 0.04 + (k % 5) * 0.025); sx.lineWidth = 1; sx.beginPath(); const rr = 12 + k * 5, ph = st * 0.005 * (1 + (k % 3)) + k; sx.ellipse(SW / 2, SH / 2 - 8, rr * 1.2, rr * 0.78, 0, ph, ph + 1.6 + (k % 4) * 0.45); sx.stroke(); }
      for (let i = 0; i < 46; i++) {
        const [x, y] = node(i), on = seen.has(i), w = i === win;
        if (on) { sx.strokeStyle = hexA(ac, w ? 0.95 : 0.14); sx.lineWidth = w ? 1.6 : 1; sx.beginPath(); sx.moveTo(SW / 2, SH / 2 - 8); sx.lineTo(x, y); sx.stroke(); }
        sx.fillStyle = w ? ac : hexA("#f3f1ec", on ? 0.6 : 0.18); const s = w ? 8 + Math.sin(st * 0.15) * 2 : 4;
        if (w) { sx.shadowColor = ac; sx.shadowBlur = 18; }
        sx.fillRect(x - s / 2, y - s / 2, s, s); sx.shadowBlur = 0;
      }
      for (let i = flies.length - 1; i >= 0; i--) { const f = flies[i]; f.k += 0.05; if (f.k >= 1) { flies.splice(i, 1); continue; } const [x, y] = node(f.i); sx.fillStyle = hexA(ac, 1 - f.k * 0.5); sx.beginPath(); sx.arc(SW / 2 + (x - SW / 2) * f.k, SH / 2 - 8 + (y - SH / 2 + 8) * f.k, 2, 0, 7); sx.fill(); }
      sx.strokeStyle = ac; sx.fillStyle = hexA(ac, 0.15); sx.lineWidth = 1.2; sx.fillRect(SW / 2 - 15, SH / 2 - 23, 30, 30); sx.strokeRect(SW / 2 - 15, SH / 2 - 23, 30, 30);
      if (win >= 0) { const [x, y] = node(win); const k = (st % 50) / 50; sx.fillStyle = "#fff"; sx.beginPath(); sx.arc(SW / 2 + (x - SW / 2) * k, SH / 2 - 8 + (y - SH / 2 + 8) * k, 2.6, 0, 7); sx.fill(); }
    };
    sSize(); addEventListener("resize", sSize); onVisible(sc, (v) => (sVis = v)); requestAnimationFrame(sDraw);

    const offersEl = $("#sb-offers"), logEl = $("#sb-log"), state = $("#sb-state"), pct = $("#sb-pct");
    const log = (cls, t) => { const d = document.createElement("div"); d.className = cls; d.innerHTML = `<span>${t}</span>`; logEl.appendChild(d); while (logEl.children.length > 12) logEl.firstChild.remove(); };
    const wait = (ms) => new Promise((r) => setTimeout(r, RM ? 0 : ms));
    const hexId = (n) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
    $("#sb-go").addEventListener("click", async () => {
      if (running) return; running = true;
      const g = C.gpus.find((x) => x.label === sel.value), hours = +hIn.value, max = budget();
      const byCloud = new Map(OFF.filter((o) => o.gpu === g.label && o.num_gpus === 1).map((o) => [o.cloud, o]));
      OFF.filter((o) => o.gpu === g.label).forEach((o) => { if (!byCloud.has(o.cloud)) byCloud.set(o.cloud, o); });
      seen = new Set(); win = -1; cl.forEach((c) => (c.className = ""));
      offersEl.innerHTML = ""; logEl.innerHTML = ""; $("#sb-book-t").textContent = g.label + " offers";
      ["#st-c", "#st-p", "#st-s"].forEach((s) => ($(s).dataset.v = 0));
      $("#st-c").textContent = "0"; $("#st-p").textContent = "0.00"; $("#st-s").textContent = "0%";
      log("in", `→ POST /v1/jobs {"gpu":"${esc(g.label)}","hours":${hours},"max_usd":${max}}`);
      state.textContent = "reading 46 clouds"; await wait(350);
      const order = C.clouds.map((c, i) => i).sort(() => Math.random() - 0.5);
      let best = null, bestI = -1, n = 0;
      for (const i of order) {
        const name = C.clouds[i], o = byCloud.get(name);
        seen.add(i); flies.push({ i, k: 0 }); cl[i].className = "seen"; n++;
        pct.textContent = Math.round((n / 46) * 100) + "%"; $("#st-c").textContent = n;
        const row = document.createElement("div");
        if (o) { row.innerHTML = `<span>${esc(name)}</span><span>${usd(o.hourly_usd)}</span>`; if (!best || o.hourly_usd < best.hourly_usd) { best = o; bestI = i; } }
        else { row.className = "muted"; row.innerHTML = `<span>${esc(name)}</span><span>no stock</span>`; }
        offersEl.prepend(row); while (offersEl.children.length > 11) offersEl.lastChild.remove();
        await wait(46);
      }
      const rate = +(best.hourly_usd * (1 + C.margin)).toFixed(3), total = +(rate * hours).toFixed(2);
      win = bestI; cl[bestI].className = "win";
      const top = [...byCloud.values()].sort((a, b) => a.hourly_usd - b.hourly_usd).slice(0, 10);
      offersEl.innerHTML = top.map((o) => `<div class="${o.cloud === best.cloud ? "best" : ""}"><span>${esc(o.cloud)}</span><span>${usd(o.hourly_usd)}</span></div>`).join("");
      state.textContent = `cheapest fit: ${best.cloud}`;
      countTo($("#st-p"), rate, (v) => v.toFixed(2));
      countTo($("#st-s"), Math.max(0, (1 - rate / g.median) * 100), (v) => Math.round(v) + "%");
      await wait(300); log("warn", `← 402 Payment Required`); log("", `&nbsp;&nbsp;price ${total.toFixed(2)} USDC · ${esc(best.cloud)}`);
      await wait(500); log("in", `→ X-PAYMENT signed (USDC ${total.toFixed(2)})`);
      await wait(550); const job = "job_" + hexId(4); log("ok", `← 200 ${job} · booting`); state.textContent = `${job} on ${best.cloud}`;
      await wait(450); log("ok", `receipt 0x${hexId(4)}…${hexId(2)} written`); log("muted", `simulated · nothing was sent`);
      running = false;
    });
  }

  /* ================= GPUS ================= */
  if ($("#g-rows")) {
    let G = C.gpus.slice(), O = C.sampleOffers(), live = false, fetched = null;
    const drawG = () => {
      const q = $("#g-q").value.trim().toLowerCase(), s = $("#g-sort").value, maxSpread = Math.max(...G.map((x) => x.max / x.min));
      const rows = G.filter((x) => !q || (x.label + " " + x.gpu).toLowerCase().includes(q)).sort((a, b) => (s === "name" ? a.label.localeCompare(b.label) : s === "providers" ? b.providers - a.providers : a[s] - b[s]));
      $("#g-rows").innerHTML = rows.map((x) => { const sp = x.min ? x.max / x.min : 0; return `<tr><td data-l="GPU"><b>${esc(x.label)}</b><div class="sub">${esc(x.gpu)}</div></td><td class="r price" data-l="Lowest">${usd(x.min)}</td><td class="r mono" data-l="Median">${usd(x.median)}</td><td class="r mono" data-l="Highest">${usd(x.max)}</td><td data-l="Spread"><span class="mono">${sp ? sp.toFixed(1) + "x" : "n/a"}</span><span class="spread-bar"><i style="left:0;width:${((sp / maxSpread) * 100).toFixed(0)}%"></i></span></td><td class="r mono" data-l="Providers">${esc(x.providers)}</td><td class="r mono" data-l="Offers">${esc(x.offers)}</td></tr>`; }).join("") || `<tr><td colspan="7" class="empty">No GPU matches.</td></tr>`;
      $("#g-count").textContent = `${rows.length} of ${G.length} GPU types${live ? "" : " · indicative sample"}`;
    };
    const drawO = () => {
      const f = $("#o-gpu").value, rows = O.filter((o) => !f || (o.gpu_name || o.gpu) === f).sort((a, b) => a.hourly_usd - b.hourly_usd);
      $("#o-rows").innerHTML = rows.slice(0, 40).map((o) => `<tr><td data-l="GPU"><b>${esc(o.gpu_name || o.gpu)}</b></td><td class="r mono" data-l="GPUs">${esc(o.num_gpus)}</td><td class="r mono" data-l="VRAM">${esc(o.vram_gb)} GB</td><td data-l="Cloud">${esc(o.cloud)}</td><td class="sub" data-l="Region">${esc((o.regions || [])[0] || "")}${(o.regions || []).length > 1 ? ` +${o.regions.length - 1}` : ""}</td><td class="r mono" data-l="Cloud price">${usd(o.hourly_usd)}</td><td class="r price" data-l="Our rate">${usd(o.our_usdc_per_hour, 3)}</td><td class="r sub" data-l="Boot">${o.boot_min ? `${o.boot_min} to ${o.boot_max} min` : ""}</td></tr>`).join("") || `<tr><td colspan="8" class="empty">No offers right now.</td></tr>`;
      $("#o-count").textContent = `${Math.min(40, rows.length)} of ${rows.length} offer${rows.length === 1 ? "" : "s"} from ${new Set(rows.map((o) => o.cloud)).size} clouds${live ? "" : " · sample"}`;
    };
    const fillSel = () => { const v = $("#o-gpu").value; $("#o-gpu").innerHTML = `<option value="">All GPUs</option>` + [...new Set(O.map((o) => o.gpu_name || o.gpu))].map((g) => `<option${g === v ? " selected" : ""}>${esc(g)}</option>`).join(""); };
    const setSrc = () => { $("#o-src").textContent = live ? (fetched ? "Read " + new Date(fetched).toLocaleTimeString() : "Live") : "Indicative sample"; const b = $("#o-launch"); b.textContent = live ? "Live feed" : "Sample data"; b.className = "badge" + (live ? " ok" : ""); };
    $("#g-q").addEventListener("input", drawG); $("#g-sort").addEventListener("change", drawG); $("#o-gpu").addEventListener("change", drawO);
    fillSel(); drawG(); drawO(); setSrc();
    (async () => {
      try { const d = await C.get("/api/v1/gpus"); if (d.source === "live" && d.gpus && d.gpus.length) { G = d.gpus; live = true; drawG(); } } catch {}
      try { const d = await C.get("/api/v1/gpu/offers"); if (d.source === "live" && d.offers && d.offers.length) { O = d.offers; fetched = d.fetched_at; live = true; fillSel(); drawO(); } } catch {}
      setSrc();
    })();
  }

  /* ================= PRICING CALCULATOR ================= */
  if ($("#c-gpu")) {
    const g = $("#c-gpu"), n = $("#c-n"), h = $("#c-h"), mode = $("#c-mode");
    g.innerHTML = C.gpus.map((x) => `<option${x.label === "H100" ? " selected" : ""}>${esc(x.label)}</option>`).join("");
    const calc = () => {
      const x = C.gpus.find((y) => y.label === g.value), hrs = +h.value, cnt = +n.value;
      $("#c-hv").textContent = hrs + " h";
      const cloud = x[mode.value] * hrs * cnt, fee = cloud * C.margin, total = cloud + fee, med = x.median * hrs * cnt * (1 + C.margin);
      countTo($("#c-total"), total, (v) => "$" + v.toFixed(2), 600);
      $("#c-cloud").textContent = usd(cloud); $("#c-fee").textContent = usd(fee); $("#c-med").textContent = usd(med);
      $("#c-save").textContent = usd(Math.max(0, med - total));
    };
    [g, n, h, mode].forEach((el) => el.addEventListener("input", calc)); calc();
  }

  /* ================= DOCS ================= */
  const doc = $("#doc");
  if (doc) {
    const secs = $$("section[id]", doc), links = $$(".docs-nav a[href^='#']");
    const toc = $("#toc");
    const buildToc = (sec) => { toc.innerHTML = $$("h3", sec).map((h3, i) => { if (!h3.id) h3.id = sec.id + "-" + i; return `<a href="#${h3.id}">${esc(h3.textContent)}</a>`; }).join("") || `<a href="#${sec.id}">${esc(sec.dataset.title)}</a>`; };
    let cur = null;
    const spy = () => {
      let c = secs[0]; for (const s of secs) if (s.getBoundingClientRect().top < 140) c = s;
      if (c !== cur) { cur = c; links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + c.id)); buildToc(c); const on = links.find((a) => a.classList.contains("on")); if (on && innerWidth < 1080) on.scrollIntoView({ block: "nearest", inline: "center" }); }
    };
    addEventListener("scroll", spy, { passive: true }); spy();
    const q = $("#docs-q");
    q && q.addEventListener("input", () => {
      const v = q.value.trim().toLowerCase();
      secs.forEach((s) => { const hit = !v || s.textContent.toLowerCase().includes(v); s.hidden = !hit; });
      links.forEach((a) => { const s = $(a.getAttribute("href")); a.hidden = s ? s.hidden : false; });
    });
  }
})();
