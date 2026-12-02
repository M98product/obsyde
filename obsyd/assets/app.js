/* Obsyd app: wallet on Elysium + x402 "exact-tx" flow against the Obsyd API. */
{
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const API = (window.OBSYD && window.OBSYD.api) || "";
  const st = { addr: null, chainOk: false, cfg: null, mq: null, gq: null, job: null, poll: null };
  const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");
  const usdc = (units) => (Number(units) / 1e6).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  const log = (el, cls, t) => { const d = document.createElement("div"); d.className = cls; d.textContent = t; $(el).prepend(d); };
  const eth = () => window.ethereum;

  /* -------- API -------- */
  async function api(path, opt = {}) {
    const r = await fetch(API + path, { ...opt, headers: { "content-type": "application/json", ...(opt.headers || {}) } });
    let j = null; try { j = await r.json(); } catch {}
    return { status: r.status, body: j || {}, headers: r.headers };
  }
  async function status() {
    const r = await api("/api/status").catch(() => null);
    const box = $("#ap-status");
    if (!r || r.status !== 200) { box.className = "ap-status bad"; box.innerHTML = `<span class="dot"></span><span>The API is not reachable from here. Deploy the site on Vercel to use the app.</span>`; return; }
    st.cfg = r.body; const f = r.body.features;
    const chip = (ok, t) => `<span class="ap-chip ${ok ? "ok" : ""}">${ok ? "●" : "○"} ${t}</span>`;
    box.className = "ap-status ok";
    box.innerHTML = `<span class="dot"></span><span>API online</span>${chip(f.payments, "payments")}${chip(f.models, "models")}${chip(f.gpu_prices, "GPU prices")}${chip(f.gpu_launch, "GPU launch")}${chip(f.receipts_on_chain, "receipts on chain")}${f.missing_for_payments.length ? `<span class="ap-miss">missing: ${esc(f.missing_for_payments.join(", "))}</span>` : ""}`;
    loadModels(); loadGpus();
  }

  /* -------- wallet -------- */
  const CHAIN_HEX = () => "0x" + Number(st.cfg?.network?.chainId || 99901).toString(16);
  async function connect() {
    if (!eth()) { $("#w-hint").textContent = "No browser wallet found. Install Rabby or MetaMask, then reload."; return; }
    const [a] = await eth().request({ method: "eth_requestAccounts" });
    st.addr = a; $("#w-addr").textContent = short(a); $("#w-connect").textContent = "Connected";
    await ensureChain(); await balance();
    eth().on && eth().on("accountsChanged", (x) => { st.addr = x[0] || null; $("#w-addr").textContent = st.addr ? short(st.addr) : "not connected"; balance(); });
    eth().on && eth().on("chainChanged", () => { checkChain(); balance(); });
  }
  async function checkChain() { const c = await eth().request({ method: "eth_chainId" }); st.chainOk = c.toLowerCase() === CHAIN_HEX(); $("#w-net").textContent = st.chainOk ? `Elysium (${parseInt(c, 16)})` : `wrong network (${parseInt(c, 16)})`; $("#w-net").className = "ap-v " + (st.chainOk ? "good" : "warn"); return st.chainOk; }
  async function ensureChain() {
    if (await checkChain()) return true;
    try { await eth().request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX() }] }); }
    catch (e) {
      if (e.code === 4902 && st.cfg?.network?.walletRpc) await eth().request({ method: "wallet_addEthereumChain", params: [{ chainId: CHAIN_HEX(), chainName: "Elysium", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: [st.cfg.network.walletRpc], blockExplorerUrls: st.cfg.network.explorer ? [st.cfg.network.explorer] : undefined }] });
      else $("#w-hint").textContent = "Add the Elysium network (chain ID 99901) in your wallet, then try again.";
    }
    return checkChain();
  }
  async function balance() {
    if (!st.addr || !st.cfg) return;
    try {
      const data = "0x70a08231" + st.addr.slice(2).toLowerCase().padStart(64, "0");
      const r = await eth().request({ method: "eth_call", params: [{ to: st.cfg.network.usdc, data }, "latest"] });
      $("#w-bal").textContent = usdc(BigInt(r)) + " USDC";
    } catch { $("#w-bal").textContent = "—"; }
  }
  async function payUsdc(accept) {
    if (!st.addr) await connect();
    if (!(await ensureChain())) throw new Error("Switch your wallet to Elysium first.");
    const data = "0xa9059cbb" + accept.payTo.slice(2).toLowerCase().padStart(64, "0") + BigInt(accept.maxAmountRequired).toString(16).padStart(64, "0");
    return eth().request({ method: "eth_sendTransaction", params: [{ from: st.addr, to: accept.asset, data, value: "0x0" }] });
  }
  const xpay = (quoteId, txHash) => btoa(JSON.stringify({ x402Version: 1, scheme: "exact-tx", network: "elysium", payload: { txHash, quoteId } }));
  async function retryPaid(path, body, accept, txHash, logEl) {
    for (let i = 0; i < 40; i++) {
      const r = await api(path, { method: "POST", body: JSON.stringify(body), headers: { "x-payment": xpay(accept.extra.quoteId, txHash) } });
      if (r.status === 402 && r.body.error === "payment_pending") { if (i % 3 === 0) log(logEl, "", "waiting for the transaction…"); await new Promise((s) => setTimeout(s, 2000)); continue; }
      return r;
    }
    throw new Error("The transaction was not seen in time. Keep the tx hash; retry later with the same quote.");
  }
  const quoteHtml = (a, q) => `<div class="ap-price">${usdc(a.maxAmountRequired)} <small>USDC</small></div><div class="ap-qd">${esc(a.description)}</div><div class="ap-qd mono">pay to ${short(a.payTo)} · quote ${esc(q.quoteId)} · valid 15 min</div>`;

  /* -------- models -------- */
  async function loadModels() {
    const r = await api("/api/v1/models").catch(() => null), sel = $("#m-model");
    const ms = r?.body?.models || [];
    sel.innerHTML = ms.length ? ms.map((m) => `<option value="${esc(m.id)}">${esc(m.id)} · $${m.usd_per_m_input}/$${m.usd_per_m_output} per 1M</option>`).join("") : `<option value="">No model available</option>`;
  }
  const mBody = () => ({ prompt: $("#m-prompt").value, max_tokens: +$("#m-max").value });
  const mPath = () => "/api/v1/run/" + encodeURIComponent($("#m-model").value.replace(/\//g, "~"));
  $("#m-max").addEventListener("input", () => { $("#m-maxv").textContent = $("#m-max").value; st.mq = null; $("#m-pay").disabled = true; });
  $("#m-prompt").addEventListener("input", () => { st.mq = null; $("#m-pay").disabled = true; });
  $("#m-quote").addEventListener("click", async () => {
    $("#m-q").innerHTML = "…";
    const r = await api(mPath(), { method: "POST", body: JSON.stringify(mBody()) });
    if (r.status !== 402) { $("#m-q").innerHTML = `<div class="ap-err">${esc(r.body.message || r.body.error || r.status)}</div>`; return; }
    st.mq = { a: r.body.accepts[0], q: r.body.quote, body: mBody(), path: mPath() };
    $("#m-q").innerHTML = quoteHtml(st.mq.a, st.mq.q); $("#m-pay").disabled = false;
  });
  $("#m-pay").addEventListener("click", async () => {
    const m = st.mq; if (!m) return; $("#m-pay").disabled = true;
    try {
      log("#m-log", "", "confirm the USDC transfer in your wallet…");
      const tx = await payUsdc(m.a); log("#m-log", "ok", "sent " + short(tx));
      const r = await retryPaid(m.path, m.body, m.a, tx, "#m-log");
      if (r.status !== 200) { log("#m-log", "bad", `${r.body.error}: ${r.body.message || ""}`); if (r.body.receipt) log("#m-log", "", "receipt " + r.body.receipt); return; }
      $("#m-out").textContent = r.body.output; $("#m-meta").textContent = `${r.body.model} · ${r.body.usage?.completion_tokens ?? "?"} tokens`;
      log("#m-log", "ok", "receipt " + r.body.receipt + (r.body.receipt_tx ? " · on chain " + short(r.body.receipt_tx) : "")); balance(); st.mq = null;
    } catch (e) { log("#m-log", "bad", e.message || String(e)); $("#m-pay").disabled = false; }
  });

  /* -------- GPUs -------- */
  async function loadGpus() {
    const r = await api("/api/v1/gpus").catch(() => null), sel = $("#g-gpu");
    const gs = r?.body?.source === "live" ? r.body.gpus.slice().sort((a, b) => a.min - b.min) : [];
    sel.innerHTML = gs.length ? gs.map((g) => `<option value="${esc(g.label)}">${esc(g.label)} · from $${g.min.toFixed(2)}/h · ${g.offers} offers</option>`).join("") : `<option value="">No live GPU offers (provider key missing)</option>`;
  }
  const gBody = () => ({ gpu: $("#g-gpu").value, count: +$("#g-count").value, hours: +$("#g-hours").value, max_usd: +$("#g-max").value, image: $("#g-image").value });
  ["#g-gpu", "#g-count", "#g-hours", "#g-max", "#g-image"].forEach((s) => $(s).addEventListener("input", () => { st.gq = null; $("#g-pay").disabled = true; }));
  $("#g-quote").addEventListener("click", async () => {
    $("#g-q").innerHTML = "…";
    const r = await api("/api/v1/jobs", { method: "POST", body: JSON.stringify(gBody()) });
    if (r.status !== 402) { $("#g-q").innerHTML = `<div class="ap-err">${esc(r.body.message || r.body.error || r.status)}</div>`; return; }
    st.gq = { a: r.body.accepts[0], q: r.body.quote, body: gBody() };
    $("#g-q").innerHTML = quoteHtml(st.gq.a, st.gq.q) + `<div class="ap-qd">${esc(r.body.quote.cloud)} · ${esc(r.body.quote.region)} · $${r.body.quote.cloud_usd_per_hour}/h at the cloud</div>`; $("#g-pay").disabled = false;
  });
  const showJob = (j) => { st.job = j; $("#g-out").textContent = JSON.stringify(j, null, 2); $("#g-meta").textContent = `${j.status}`; $("#g-stop").disabled = !(j.status === "running" || j.status === "booting"); };
  async function pollJob() { if (!st.job) return; const r = await api("/api/v1/jobs/" + st.job.job); if (r.status === 200) { showJob(r.body); if (r.body.status === "done") { clearInterval(st.poll); log("#g-log", "ok", "receipt " + r.body.receipt); balance(); } } }
  $("#g-pay").addEventListener("click", async () => {
    const g = st.gq; if (!g) return; $("#g-pay").disabled = true;
    try {
      log("#g-log", "", "confirm the USDC transfer in your wallet…");
      const tx = await payUsdc(g.a); log("#g-log", "ok", "sent " + short(tx));
      const r = await retryPaid("/api/v1/jobs", g.body, g.a, tx, "#g-log");
      if (r.status !== 200) { log("#g-log", "bad", `${r.body.error}: ${r.body.message || ""}`); return; }
      showJob(r.body); log("#g-log", "ok", "job " + r.body.job + " booting"); clearInterval(st.poll); st.poll = setInterval(pollJob, 10000); st.gq = null;
    } catch (e) { log("#g-log", "bad", e.message || String(e)); $("#g-pay").disabled = false; }
  });
  $("#g-stop").addEventListener("click", async () => {
    if (!st.job) return;
    try {
      const ts = Math.floor(Date.now() / 1000), msg = `stop:${st.job.job}:${ts}`;
      const sig = await eth().request({ method: "personal_sign", params: [msg, st.addr] });
      const r = await api(`/api/v1/jobs/${st.job.job}/stop`, { method: "POST", headers: { "x-timestamp": String(ts), "x-signature": sig } });
      if (r.status === 200) { showJob(r.body); log("#g-log", "ok", "stopped · receipt " + r.body.receipt); clearInterval(st.poll); balance(); }
      else log("#g-log", "bad", r.body.message || r.status);
    } catch (e) { log("#g-log", "bad", e.message || String(e)); }
  });

  /* -------- receipts -------- */
  async function showReceipt(id) { const r = await api("/api/v1/receipts/" + encodeURIComponent(id)); $("#r-out").textContent = JSON.stringify(r.body, null, 2); $("#r-meta").textContent = r.status === 200 ? r.body.kind : "not found"; }
  $("#r-get").addEventListener("click", () => $("#r-id").value && showReceipt($("#r-id").value.trim()));
  $("#r-mine").addEventListener("click", async () => {
    if (!st.addr) await connect(); if (!st.addr) return;
    const r = await api("/api/v1/jobs?payer=" + st.addr);
    const list = r.body.receipts || [];
    $("#r-list").innerHTML = list.length ? list.map((x) => `<button data-r="${esc(x.receipt)}"><b>${esc(x.receipt)}</b><span>${esc(x.job || "model call")} · ${esc(new Date(x.at).toLocaleString())}</span></button>`).join("") : `<p class="ap-hint">No receipt for this wallet yet.</p>`;
  });
  $("#r-list").addEventListener("click", (e) => { const b = e.target.closest("button[data-r]"); if (b) showReceipt(b.dataset.r); });

  /* -------- tabs -------- */
  $("#ap-tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $$("#ap-tabs button").forEach((x) => x.classList.toggle("on", x === b)); $$(".ap-pane").forEach((p) => (p.hidden = p.id !== "p-" + b.dataset.t)); });
  $("#w-connect").addEventListener("click", () => connect().catch((e) => ($("#w-hint").textContent = e.message || String(e))));
  status();
}
