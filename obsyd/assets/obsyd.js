/* Obsyd front-end: motion, sandbox, GPU tables. No dependencies. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const C = window.OBSYD || {};
  const page = document.body.dataset.page;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = (v, d = 2) => (v == null || isNaN(v) ? "n/a" : "$" + Number(v).toFixed(d));
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#35e0c8";
  const hexA = (hex, a) => { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

  /* ---------- config links ---------- */
  $$("[data-link]").forEach((a) => { const v = C[a.dataset.link]; if (v && v !== "#") a.href = v; });
  $$("[data-ca]").forEach((box) => {
    if (C.ca) $("[data-ca-text]", box).textContent = C.ca;
    const b = $("[data-copy-ca]", box);
    b.addEventListener("click", async () => {
      const txt = C.ca || ""; if (!txt) { b.textContent = "Soon"; setTimeout(() => (b.textContent = "Copy"), 1200); return; }
      try { await navigator.clipboard.writeText(txt); b.textContent = "Copied"; } catch { b.textContent = "Select it"; }
      setTimeout(() => (b.textContent = "Copy"), 1400);
    });
  });

  /* ---------- theme ---------- */
  $$("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("obsyd-theme", t); } catch {}
  }));

  /* ---------- menu ---------- */
  const mb = $("#menu-btn"), nl = $("#nav-links");
  if (mb && nl) {
    mb.addEventListener("click", () => { const o = nl.classList.toggle("open"); mb.setAttribute("aria-expanded", o); document.body.style.overflow = o ? "hidden" : ""; });
    $$("a", nl).forEach((a) => a.addEventListener("click", () => { nl.classList.remove("open"); mb.setAttribute("aria-expanded", false); document.body.style.overflow = ""; }));
  }

  /* ---------- header + progress ---------- */
  const hdr = $("#hdr"), sp = $("#scroll-progress");
  const onScroll = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    hdr && hdr.classList.toggle("scrolled", y > 8);
    sp && sp.style.setProperty("--p", h > 0 ? Math.min(1, y / h).toFixed(4) : 0);
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ---------- reveal ---------- */
  if (page !== "index") $$("main > .section > .wrap > *").forEach((el, i) => { el.classList.add("rv"); el.style.setProperty("--d", ((i % 3) * 0.06).toFixed(2) + "s"); });
  const io = "IntersectionObserver" in window && !RM ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }) : null;
  $$(".rv").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));

  /* ---------- statements: words light up with scroll ---------- */
  $$("[data-words]").forEach((p) => {
    const parts = [];
    p.childNodes.forEach((n) => {
      if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach((t) => parts.push(t.trim() ? `<span class="w">${esc(t)}</span>` : t));
      else { const cls = n.className || ""; n.textContent.split(/(\s+)/).forEach((t) => parts.push(t.trim() ? `<span class="w ${cls}">${esc(t)}</span>` : t)); }
    });
    p.innerHTML = parts.join("");
    const ws = $$(".w", p);
    const upd = () => {
      const r = p.getBoundingClientRect();
      const prog = RM ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (innerHeight * 0.5 + r.height * 0.5)));
      const n = Math.round(prog * ws.length);
      ws.forEach((w, i) => w.classList.toggle("on", i < n));
    };
    addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
  });

  /* ---------- pointer effects ---------- */
  if (fine && !RM) {
    const glow = $(".cursor-glow");
    addEventListener("pointermove", (e) => {
      document.body.classList.add("has-mouse");
      if (glow) { glow.style.setProperty("--cx", e.clientX + "px"); glow.style.setProperty("--cy", e.clientY + "px"); }
      const c = e.target.closest && e.target.closest(".card,.cta,.feat,.pc");
      if (c) { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }
    }, { passive: true });
    $$(".magnetic").forEach((b) => {
      b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.24).toFixed(1)}px)`; });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
  }

  /* ---------- code tabs + typed lines + copy ---------- */
  const typeIn = (pre) => {
    if (!pre.dataset.split) { pre.innerHTML = pre.innerHTML.split("\n").map((l) => `<span class="tl">${l || " "}</span>`).join(""); pre.dataset.split = 1; }
    const ls = $$(".tl", pre); ls.forEach((l) => l.classList.remove("v"));
    if (RM) { ls.forEach((l) => l.classList.add("v")); return; }
    ls.forEach((l, i) => setTimeout(() => l.classList.add("v"), 70 * i));
  };
  $$("[data-tabs]").forEach((g) => {
    const key = g.dataset.tabs;
    g.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      $$("button", g).forEach((x) => x.classList.toggle("on", x === b));
      $$(`[data-pane^="${key}:"]`).forEach((p) => { p.hidden = p.dataset.pane !== `${key}:${b.dataset.t}`; if (!p.hidden && p.classList.contains("typed")) typeIn(p); });
    });
  });
  $$("pre.typed").forEach((pre) => {
    if (pre.hidden) return;
    if (!io) return typeIn(pre);
    const o = new IntersectionObserver((es) => { if (es[0].isIntersecting) { o.disconnect(); typeIn(pre); } }, { threshold: 0.3 }); o.observe(pre);
  });
  $$("[data-copy-active]").forEach((b) => b.addEventListener("click", async () => {
    const p = $$(`[data-pane^="${b.dataset.copyActive}:"]`).find((x) => !x.hidden);
    const txt = p ? p.innerText.split("\n").filter((l) => !/^\s*(#|←)/.test(l)).join("\n").trim() : "";
    try { await navigator.clipboard.writeText(txt); b.textContent = "Copied"; } catch { b.textContent = "Select it"; }
    setTimeout(() => (b.textContent = "Copy"), 1400);
  }));

  /* ---------- count up ---------- */
  const countTo = (el, to, fmt = (v) => Math.round(v), dur = 900) => {
    if (!el) return; const from = parseFloat(el.dataset.v || 0) || 0; el.dataset.v = to;
    if (RM) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  /* ================= INDEX ================= */
  if (page === "index") {
    /* Hero vortex: particles spiral into a GPU die, 46 nodes on the outer ring */
    const cv = $("#vortex");
    if (cv) {
      const ctx = cv.getContext("2d");
      let W, H, cx, cy, R, mob = false, dpr = Math.min(1.6, devicePixelRatio || 1), parts = [], t = 0, vis = true;
      const size = () => {
        const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        mob = W < 900; cx = mob ? W * 0.92 : W * 0.72; cy = mob ? H * 0.1 : H * 0.48; R = mob ? W * 0.55 : Math.min(W * 0.3, H * 0.52); cv.style.opacity = mob ? .55 : 1;
        const n = Math.round(Math.min(900, (W * H) / 1400));
        parts = Array.from({ length: n }, () => spawn(true));
      };
      const spawn = (any) => ({ a: Math.random() * Math.PI * 2, r: any ? 40 + Math.random() * R * 1.25 : R * (1 + Math.random() * 0.35), s: 0.4 + Math.random() * 0.9, w: Math.random() });
      const draw = () => {
        if (!vis) return requestAnimationFrame(draw);
        t += 1; const ac = accent();
        ctx.clearRect(0, 0, W, H);
        // grid haze
        ctx.strokeStyle = hexA(ac, 0.05); ctx.lineWidth = 1;
        for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.ellipse(cx, cy, R * k * 0.28, R * k * 0.28 * 0.92, t * 0.0006 * k, 0, Math.PI * 2); ctx.stroke(); }
        // particles
        for (const p of parts) {
          const om = (0.0035 + 0.42 / (p.r + 30)) * p.s * (RM ? 0 : 1);
          const a0 = p.a; p.a += om; p.r -= (0.12 + 18 / (p.r + 20)) * p.s * (RM ? 0 : 1);
          if (p.r < 34) Object.assign(p, spawn(false));
          const k = Math.min(1, (R * 1.3 - p.r) / (R * 0.6));
          const x0 = cx + Math.cos(a0) * p.r * 1.06, y0 = cy + Math.sin(a0) * p.r * 0.9;
          const x1 = cx + Math.cos(p.a) * p.r * 1.06, y1 = cy + Math.sin(p.a) * p.r * 0.9;
          ctx.strokeStyle = hexA(ac, (0.12 + 0.6 * k) * (0.4 + p.w * 0.6));
          ctx.lineWidth = 0.6 + p.w * 1.2;
          ctx.beginPath(); ctx.moveTo(x0 - (x1 - x0) * 6, y0 - (y1 - y0) * 6); ctx.lineTo(x1, y1); ctx.stroke();
        }
        // 46 cloud nodes
        for (let i = 0; i < 46; i++) {
          const a = (i / 46) * Math.PI * 2 + t * 0.0012, x = cx + Math.cos(a) * R * 1.12, y = cy + Math.sin(a) * R * 0.97;
          const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.03 - i * 0.6));
          ctx.fillStyle = hexA(ac, 0.25 + pulse * 0.6); ctx.fillRect(x - 2, y - 2, 4, 4);
        }
        // GPU die
        const d = 30 + Math.sin(t * 0.03) * 1.5;
        ctx.fillStyle = hexA(ac, 0.1); ctx.strokeStyle = hexA(ac, 0.9); ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - d, cy - d, d * 2, d * 2, 5) : ctx.rect(cx - d, cy - d, d * 2, d * 2); ctx.fill(); ctx.stroke();
        ctx.strokeRect(cx - d * 0.45, cy - d * 0.45, d * 0.9, d * 0.9);
        ctx.beginPath();
        for (let i = -2; i <= 2; i++) { const o = i * d * 0.33; ctx.moveTo(cx + o, cy - d); ctx.lineTo(cx + o, cy - d - 7); ctx.moveTo(cx + o, cy + d); ctx.lineTo(cx + o, cy + d + 7); ctx.moveTo(cx - d, cy + o); ctx.lineTo(cx - d - 7, cy + o); ctx.moveTo(cx + d, cy + o); ctx.lineTo(cx + d + 7, cy + o); }
        ctx.stroke();
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, d * 3.2); g.addColorStop(0, hexA(ac, 0.28)); g.addColorStop(1, hexA(ac, 0));
        ctx.fillStyle = g; ctx.fillRect(cx - d * 3.2, cy - d * 3.2, d * 6.4, d * 6.4);
        if (!RM) requestAnimationFrame(draw);
      };
      size(); addEventListener("resize", size);
      new IntersectionObserver((es) => (vis = es[0].isIntersecting)).observe(cv);
      draw();
    }

    /* Route ring diagram */
    const ring = $("#route-ring");
    if (ring) {
      const ns = "http://www.w3.org/2000/svg", ox = 300, oy = 130, rx = 110, ry = 105;
      let html = "";
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2 - Math.PI / 2, x = ox + Math.cos(a) * rx, y = oy + Math.sin(a) * ry;
        const win = i === 29;
        html += `<path class="${win ? "svg-line flow-dash" : "svg-dim"}" d="M90 130 Q ${(90 + x) / 2} ${130 + (y - 130) * 0.2} ${x.toFixed(1)} ${y.toFixed(1)}" opacity="${win ? 1 : 0.35}"/>`;
        html += `<rect x="${(x - 4).toFixed(1)}" y="${(y - 4).toFixed(1)}" width="8" height="8" rx="1.5" class="${win ? "svg-box" : "svg-box-dim"}"/>`;
        if (win) html += `<text class="svg-ta" x="${(x + 10).toFixed(1)}" y="${(y + 4).toFixed(1)}">cheapest fit</text>`;
      }
      ring.innerHTML = html;
    }
    /* Receipt chain diagram */
    const rc = $("#rcpt");
    if (rc) {
      const items = [["job_7c1e", "A100 · 0.4h", "0x3a9f…e1"], ["job_8f2a", "H100 · 2.0h", "0x91b0…4c"], ["job_9d04", "L40S · 1.1h", "0xc27e…08"]];
      rc.innerHTML = items.map((it, i) => {
        const x = 22 + i * 140, hl = i === 1;
        return `<rect class="${hl ? "svg-box" : "svg-box-dim"}" x="${x}" y="64" width="118" height="126" rx="8"/>
          <text class="${hl ? "svg-ta" : "svg-t"}" x="${x + 12}" y="88">${it[0]}</text>
          <path class="svg-dim" d="M${x + 12} 98h94"/>
          <text class="svg-tp" x="${x + 12}" y="118">${it[1]}</text>
          <text class="svg-t" x="${x + 12}" y="140">paid · x402</text>
          <text class="svg-t" x="${x + 12}" y="160">out ${it[2]}</text>
          <text class="svg-t" x="${x + 12}" y="178">block #${(48213 + i * 7)}</text>
          ${i < 2 ? `<path class="svg-line flow-dash" d="M${x + 118} 127h22"/>` : ""}`;
      }).join("") + `<text class="svg-t" x="220" y="226" text-anchor="middle">each receipt points to its payment and output hash</text>`;
    }

    /* Tickers */
    const tk = $("#tickers");
    if (tk) tk.innerHTML = C.gpus.slice(0, 8).map((g) => `<span><b>${esc(g.label)}</b> from ${usd(g.min)}/h</span>`).join("");

    /* ---------- Sandbox ---------- */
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

      /* sandbox canvas */
      const sc = $("#sb-canvas"), sx = sc.getContext("2d");
      let SW, SH, st = 0, seen = new Set(), win = -1, running = false, sVis = false;
      const sSize = () => { const r = sc.getBoundingClientRect(); SW = r.width; SH = r.height; const d = Math.min(1.6, devicePixelRatio || 1); sc.width = SW * d; sc.height = SH * d; sx.setTransform(d, 0, 0, d, 0, 0); };
      const node = (i) => { const a = (i / 46) * Math.PI * 2 - Math.PI / 2; return [SW / 2 + Math.cos(a) * SW * 0.36, SH / 2 - 8 + Math.sin(a) * SH * 0.34]; };
      const sDraw = () => {
        if (sVis) {
          st++; const ac = "#35e0c8"; sx.clearRect(0, 0, SW, SH);
          for (let k = 0; k < 26; k++) { // swirl
            sx.strokeStyle = hexA(ac, 0.05 + (k % 5) * 0.025); sx.lineWidth = 1;
            sx.beginPath(); const rr = 14 + k * 5.2, ph = st * 0.004 * (1 + (k % 3)) + k;
            sx.ellipse(SW / 2, SH / 2 - 8, rr * 1.15, rr * 0.75, 0, ph, ph + 1.6 + (k % 4) * 0.4); sx.stroke();
          }
          for (let i = 0; i < 46; i++) {
            const [x, y] = node(i), on = seen.has(i), w = i === win;
            if (on) { sx.strokeStyle = hexA(ac, w ? 0.95 : 0.16); sx.lineWidth = w ? 1.6 : 1; sx.beginPath(); sx.moveTo(SW / 2, SH / 2 - 8); sx.lineTo(x, y); sx.stroke(); }
            sx.fillStyle = w ? ac : hexA("#f4e6cf", on ? 0.55 : 0.18); const s = w ? 7 + Math.sin(st * 0.15) * 1.5 : 4;
            sx.fillRect(x - s / 2, y - s / 2, s, s);
          }
          sx.strokeStyle = ac; sx.fillStyle = hexA(ac, 0.15); sx.lineWidth = 1.2;
          sx.fillRect(SW / 2 - 14, SH / 2 - 22, 28, 28); sx.strokeRect(SW / 2 - 14, SH / 2 - 22, 28, 28);
          if (win >= 0) { const [x, y] = node(win); const k = (st % 60) / 60; sx.fillStyle = ac; sx.beginPath(); sx.arc(SW / 2 + (x - SW / 2) * k, SH / 2 - 8 + (y - SH / 2 + 8) * k, 2.5, 0, 7); sx.fill(); }
        }
        requestAnimationFrame(sDraw);
      };
      sSize(); addEventListener("resize", sSize);
      new IntersectionObserver((es) => (sVis = es[0].isIntersecting)).observe(sc);
      requestAnimationFrame(sDraw);

      const offersEl = $("#sb-offers"), logEl = $("#sb-log"), state = $("#sb-state"), pct = $("#sb-pct");
      const log = (cls, t) => { const d = document.createElement("div"); d.className = cls; d.innerHTML = `<span>${t}</span>`; logEl.appendChild(d); while (logEl.children.length > 12) logEl.firstChild.remove(); };
      const wait = (ms) => new Promise((r) => setTimeout(r, RM ? 0 : ms));
      const hexId = (n) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");

      $("#sb-go").addEventListener("click", async () => {
        if (running) return; running = true;
        const g = C.gpus.find((x) => x.label === sel.value), hours = +hIn.value, max = budget();
        const byCloud = new Map(OFF.filter((o) => o.gpu === g.label && o.num_gpus === 1).map((o) => [o.cloud, o]));
        OFF.filter((o) => o.gpu === g.label).forEach((o) => { if (!byCloud.has(o.cloud)) byCloud.set(o.cloud, { ...o, hourly_usd: +(o.hourly_usd).toFixed(2) }); });
        seen = new Set(); win = -1; cl.forEach((c) => c.className = "");
        offersEl.innerHTML = ""; logEl.innerHTML = ""; $("#sb-book-t").textContent = g.label + " offers";
        ["#st-c", "#st-p", "#st-s"].forEach((s) => { $(s).dataset.v = 0; });
        $("#st-c").textContent = "0"; $("#st-p").textContent = "0.00"; $("#st-s").textContent = "0%";
        log("in", `→ POST /v1/jobs {"gpu":"${g.label}","hours":${hours},"max_usd":${max}}`);
        state.textContent = "reading 46 clouds"; await wait(350);
        const order = C.clouds.map((c, i) => i).sort(() => Math.random() - 0.5);
        let best = null, bestI = -1, n = 0;
        for (const i of order) {
          const name = C.clouds[i], o = byCloud.get(name);
          seen.add(i); cl[i].className = "seen"; n++;
          pct.textContent = Math.round((n / 46) * 100) + "%"; countTo($("#st-c"), n, (v) => Math.round(v), 120);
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
        await wait(300);
        log("warn", `← 402 Payment Required`);
        log("", `&nbsp;&nbsp;price ${total.toFixed(2)} USDC · ${esc(best.cloud)}`);
        await wait(500);
        log("in", `→ X-PAYMENT signed (USDC ${total.toFixed(2)})`);
        await wait(550);
        const job = "job_" + hexId(4);
        log("ok", `← 200 ${job} · booting`);
        state.textContent = `${job} on ${best.cloud}`;
        await wait(450);
        log("ok", `receipt 0x${hexId(4)}…${hexId(2)} written`);
        log("muted", `simulated · nothing was sent`);
        running = false;
      });
    }
  }

  /* ================= GPUS ================= */
  if (page === "gpus") {
    let G = C.gpus.slice(), O = C.sampleOffers(), live = false, fetched = null;
    const drawG = () => {
      const q = $("#g-q").value.trim().toLowerCase(), s = $("#g-sort").value;
      const maxSpread = Math.max(...G.map((x) => x.max / x.min));
      const rows = G.filter((x) => !q || (x.label + " " + x.gpu).toLowerCase().includes(q))
        .sort((a, b) => (s === "name" ? a.label.localeCompare(b.label) : s === "providers" ? b.providers - a.providers : a[s] - b[s]));
      $("#g-rows").innerHTML = rows.map((x) => {
        const sp = x.min ? x.max / x.min : 0;
        return `<tr><td data-l="GPU"><b class="gpu-pill">${esc(x.label)}</b><div class="sub">${esc(x.gpu)}</div></td><td class="r price" data-l="Lowest">${usd(x.min)}</td><td class="r mono" data-l="Median">${usd(x.median)}</td><td class="r mono" data-l="Highest">${usd(x.max)}</td><td data-l="Spread"><span class="mono">${sp ? sp.toFixed(1) + "x" : "n/a"}</span><span class="spread-bar"><i style="left:0;width:${((sp / maxSpread) * 100).toFixed(0)}%"></i></span></td><td class="r mono" data-l="Providers">${esc(x.providers)}</td><td class="r mono" data-l="Offers">${esc(x.offers)}</td></tr>`;
      }).join("") || `<tr><td colspan="7" class="empty">No GPU matches.</td></tr>`;
      $("#g-count").textContent = `${rows.length} of ${G.length} GPU types${live ? "" : " · indicative sample"}`;
    };
    const drawO = () => {
      const f = $("#o-gpu").value;
      const rows = O.filter((o) => !f || (o.gpu_name || o.gpu) === f).sort((a, b) => a.hourly_usd - b.hourly_usd);
      $("#o-rows").innerHTML = rows.slice(0, 40).map((o) => `<tr><td data-l="GPU"><b>${esc(o.gpu_name || o.gpu)}</b></td><td class="r mono" data-l="GPUs">${esc(o.num_gpus)}</td><td class="r mono" data-l="VRAM">${esc(o.vram_gb)} GB</td><td data-l="Cloud">${esc(o.cloud)}</td><td class="sub" data-l="Region">${esc((o.regions || [])[0] || "")}${(o.regions || []).length > 1 ? ` +${o.regions.length - 1}` : ""}</td><td class="r mono" data-l="Cloud price">${usd(o.hourly_usd)}</td><td class="r price" data-l="Our rate">${usd(o.our_usdc_per_hour, 3)}</td><td class="r sub" data-l="Boot">${o.boot_min ? `${o.boot_min} to ${o.boot_max} min` : ""}</td></tr>`).join("") || `<tr><td colspan="8" class="empty">No offers right now.</td></tr>`;
      $("#o-count").textContent = `${Math.min(40, rows.length)} of ${rows.length} offer${rows.length === 1 ? "" : "s"} from ${new Set(rows.map((o) => o.cloud)).size} clouds${live ? "" : " · sample"}`;
    };
    const fillGpuSel = () => { const v = $("#o-gpu").value; $("#o-gpu").innerHTML = `<option value="">All GPUs</option>` + [...new Set(O.map((o) => o.gpu_name || o.gpu))].map((g) => `<option${g === v ? " selected" : ""}>${esc(g)}</option>`).join(""); };
    const setSrc = () => {
      $("#o-src").textContent = live ? (fetched ? "Read " + new Date(fetched).toLocaleTimeString() : "Live") : "Indicative sample";
      const b = $("#o-launch"); b.textContent = live ? "Live feed" : "Sample data"; b.className = "badge" + (live ? " ok" : "");
    };
    $("#g-q").addEventListener("input", drawG); $("#g-sort").addEventListener("change", drawG); $("#o-gpu").addEventListener("change", drawO);
    fillGpuSel(); drawG(); drawO(); setSrc();
    (async () => {
      try { const d = await C.get("/api/v1/gpus"); if (d.gpus && d.gpus.length) { G = d.gpus; live = true; drawG(); } } catch {}
      try { const d = await C.get("/api/v1/gpu/offers"); if (d.offers && d.offers.length) { O = d.offers; fetched = d.fetched_at; live = true; fillGpuSel(); drawO(); } } catch {}
      setSrc();
    })();
  }
})();
