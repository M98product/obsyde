/* Obsyd Docs: search (⌘K), sidebar drawer, on-this-page spy, copy page */
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const IDX = window.DOCS_INDEX || [];

  /* keep the sidebar's current item in view, and its scroll position between pages */
  const side = $("#dside");
  try { const y = sessionStorage.getItem("obsyd-side"); if (y) side.scrollTop = +y; } catch {}
  const cur = $("a[aria-current]", side);
  if (cur) { const r = cur.getBoundingClientRect(), s = side.getBoundingClientRect(); if (r.top < s.top || r.bottom > s.bottom) cur.scrollIntoView({ block: "center" }); }
  addEventListener("pagehide", () => { try { sessionStorage.setItem("obsyd-side", side.scrollTop); } catch {} });

  /* mobile drawer */
  const mb = $("#dmenu"), scrim = $("#dscrim");
  const setOpen = (o) => { side.classList.toggle("open", o); scrim.classList.toggle("open", o); mb.setAttribute("aria-expanded", o); };
  mb.addEventListener("click", () => setOpen(!side.classList.contains("open")));
  scrim.addEventListener("click", () => setOpen(false));

  /* on this page */
  const main = $("#content"), tl = $$(".dtoc a");
  if (tl.length) {
    const hs = tl.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
    const spy = () => { let c = hs[0]; for (const h of hs) if (h.getBoundingClientRect().top < 140) c = h; tl.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + c.id)); };
    main.addEventListener("scroll", spy, { passive: true }); spy();
  }

  /* copy page as plain text */
  const cp = $("[data-copy-page]");
  cp && cp.addEventListener("click", async () => {
    const t = $("h1").textContent + "\n\n" + $(".dlead").innerText + "\n\n" + $(".dbody").innerText.replace(/\nCopy\n/g, "\n");
    try { await navigator.clipboard.writeText(t); cp.textContent = "Copied"; } catch { cp.textContent = "Select it"; }
    setTimeout(() => (cp.textContent = "Copy page"), 1400);
  });
  $$("[data-help]").forEach((b) => b.addEventListener("click", () => { $$("[data-help]").forEach((x) => x.classList.remove("on")); b.classList.add("on"); b.parentElement.querySelector("span").textContent = "Thanks for telling us."; }));

  /* search */
  const sk = $("#sk"), q = $("#sk-q"), res = $("#sk-res");
  let sel = 0, hits = [];
  const open = () => { sk.hidden = false; q.value = ""; render(); setTimeout(() => q.focus(), 10); };
  const close = () => { sk.hidden = true; };
  const hl = (txt, words) => { let s = esc(txt); words.forEach((w) => { if (w) s = s.replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>"); }); return s; };
  const render = () => {
    const v = q.value.trim().toLowerCase(), words = v.split(/\s+/).filter(Boolean);
    hits = !words.length ? IDX.slice(0, 8).map((p) => ({ p, s: "" })) : IDX.map((p) => {
      const hay = (p.t + " " + p.h.join(" ") + " " + p.x).toLowerCase();
      if (!words.every((w) => hay.includes(w))) return null;
      let score = 0; words.forEach((w) => { if (p.t.toLowerCase().includes(w)) score += 10; if (p.h.join(" ").toLowerCase().includes(w)) score += 4; score += 1; });
      const i = p.x.toLowerCase().indexOf(words[0]); const s = i < 0 ? p.x.slice(0, 120) : (i > 40 ? "…" : "") + p.x.slice(Math.max(0, i - 40), i + 100);
      return { p, s, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 10);
    sel = 0;
    res.innerHTML = hits.length ? hits.map((h, i) => `<a href="${esc(h.p.u)}" class="${i === 0 ? "on" : ""}"><small>${esc(h.p.g)}</small><b>${hl(h.p.t, words)}</b><span>${hl(h.s || h.p.x.slice(0, 110), words)}</span></a>`).join("") : `<div class="none">No page matches “${esc(v)}”.</div>`;
  };
  $("#dsearch").addEventListener("click", open);
  q.addEventListener("input", render);
  sk.addEventListener("click", (e) => { if (e.target === sk) close(); });
  addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); sk.hidden ? open() : close(); return; }
    if (e.key === "/" && sk.hidden && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); open(); return; }
    if (sk.hidden) { if (e.key === "Escape") setOpen(false); return; }
    const as = $$("a", res);
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!as.length) return; sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + as.length) % as.length; as.forEach((a, i) => a.classList.toggle("on", i === sel)); as[sel].scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter" && as[sel]) { e.preventDefault(); location.href = as[sel].href; }
  });
}
