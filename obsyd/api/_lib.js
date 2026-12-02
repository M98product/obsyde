// Obsyd backend helpers — shared by every /api function.
// Everything secret comes from Vercel environment variables (Settings → Environment Variables).
import { createPublicClient, createWalletClient, http, defineChain, decodeEventLog, parseAbi, encodeFunctionData, verifyMessage, isAddress, getAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import crypto from "node:crypto";

/* ------------------------------------------------------------------ config */
export const ENV = {
  groqKey: process.env.GROQ_API_KEY || "",
  vastKey: process.env.VAST_API_KEY || "",
  runpodKey: process.env.RUNPOD_API_KEY || "",
  rpc: process.env.ELYSIUM_RPC_URL || "",                 // e.g. https://elysium-mainnet.g.alchemy.com/v2/KEY
  walletRpc: process.env.ELYSIUM_PUBLIC_RPC_URL || "",    // optional, shown to wallets that need to add the chain
  payTo: process.env.OBSYD_PAY_TO || "",                  // your wallet: receives every payment
  signerKey: process.env.OBSYD_SIGNER_KEY || "",          // optional hot wallet: writes receipts on chain + sends refunds
  kvUrl: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "",
  kvToken: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "",
  margin: Number(process.env.OBSYD_MARGIN || 0.10),
  chainId: Number(process.env.ELYSIUM_CHAIN_ID || 99901),
  usdc: (process.env.ELYSIUM_USDC || "0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65").toLowerCase(),
  explorer: process.env.ELYSIUM_EXPLORER_URL || "",
  minUsd: Number(process.env.OBSYD_MIN_CHARGE_USD || 0.01),
};
export const USDC_DECIMALS = 6;
export const elysium = defineChain({
  id: ENV.chainId, name: "Elysium", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: [ENV.rpc || "https://invalid.local"] } },
});
const ERC20 = parseAbi(["event Transfer(address indexed from, address indexed to, uint256 value)", "function transfer(address to, uint256 value) returns (bool)"]);

/* ------------------------------------------------------------------ http */
export function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type,x-payment,x-signature,x-timestamp");
  res.setHeader("Access-Control-Expose-Headers", "x-payment-response");
}
export function send(res, status, body, cache) {
  cors(res);
  res.setHeader("content-type", "application/json; charset=utf-8");
  if (cache) res.setHeader("cache-control", cache);
  res.status(status).send(JSON.stringify(body, null, 2));
}
export const fail = (res, status, error, message, extra = {}) => send(res, status, { error, message, ...extra });
export async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
export function preflight(req, res) { if (req.method === "OPTIONS") { cors(res); res.status(204).end(); return true; } return false; }

/* ------------------------------------------------------------------ KV (Upstash REST) */
export const kvReady = () => Boolean(ENV.kvUrl && ENV.kvToken);
async function kvCmd(cmd) {
  const r = await fetch(ENV.kvUrl, { method: "POST", headers: { authorization: `Bearer ${ENV.kvToken}`, "content-type": "application/json" }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error("kv " + r.status);
  return (await r.json()).result;
}
export const kv = {
  get: async (k) => { const v = await kvCmd(["GET", k]); return v == null ? null : JSON.parse(v); },
  set: async (k, v, ttl) => kvCmd(ttl ? ["SET", k, JSON.stringify(v), "EX", String(ttl)] : ["SET", k, JSON.stringify(v)]),
  setnx: async (k, v) => (await kvCmd(["SET", k, JSON.stringify(v), "NX"])) === "OK",
  lpush: async (k, v) => kvCmd(["LPUSH", k, JSON.stringify(v)]),
  lrange: async (k, a, b) => (await kvCmd(["LRANGE", k, String(a), String(b)])).map((x) => JSON.parse(x)),
};

/* ------------------------------------------------------------------ ids, money */
export const id = (p) => `${p}_${crypto.randomBytes(5).toString("hex")}`;
export const sha256 = (data) => crypto.createHash("sha256").update(typeof data === "string" ? data : JSON.stringify(data)).digest("hex");
export const toUnits = (usd) => BigInt(Math.ceil(Math.max(usd, 0) * 10 ** USDC_DECIMALS));
export const fromUnits = (u) => (Number(BigInt(u)) / 10 ** USDC_DECIMALS).toFixed(6);

/* ------------------------------------------------------------------ x402 on Elysium
   Facilitators do not serve Elysium, so Obsyd verifies payments itself.
   Scheme "exact-tx": the client sends a plain USDC transfer on Elysium to payTo,
   then repeats the request with X-PAYMENT = base64(JSON{ x402Version, scheme, network, payload:{ txHash, quoteId } }). */
export const paymentsReady = () => Boolean(ENV.rpc && isAddress(ENV.payTo) && kvReady());
export function paymentsMissing() {
  const m = [];
  if (!ENV.rpc) m.push("ELYSIUM_RPC_URL");
  if (!isAddress(ENV.payTo)) m.push("OBSYD_PAY_TO");
  if (!kvReady()) m.push("KV_REST_API_URL / KV_REST_API_TOKEN");
  return m;
}
export async function createQuote({ resource, usd, description, params, meta }) {
  const quoteId = id("q");
  const amount = toUnits(Math.max(usd, ENV.minUsd));
  const q = { quoteId, resource, amount: amount.toString(), usd: Number(fromUnits(amount)), params, meta, paramsHash: sha256(params || {}), created: Date.now() };
  await kv.set(`quote:${quoteId}`, q, 900);
  return q;
}
export function send402(res, q, description, error = "payment_required", message) {
  res.setHeader("cache-control", "no-store");
  send(res, 402, {
    x402Version: 1, error, message: message || "Pay this quote in USDC on Elysium, then repeat the same request with X-PAYMENT.",
    accepts: [{
      scheme: "exact-tx", network: "elysium", chainId: ENV.chainId, asset: getAddress(ENV.usdc), payTo: getAddress(ENV.payTo),
      maxAmountRequired: q.amount, resource: q.resource, description, mimeType: "application/json", maxTimeoutSeconds: 900,
      extra: { decimals: USDC_DECIMALS, symbol: "USDC", quoteId: q.quoteId, usd: q.usd },
    }],
    quote: { quoteId: q.quoteId, usd: q.usd, expires_in: 900, ...(q.meta || {}) },
  });
}
export function readPaymentHeader(req) {
  const h = req.headers["x-payment"]; if (!h) return null;
  try { const j = JSON.parse(Buffer.from(String(h), "base64").toString("utf8")); return j && j.payload ? j : null; } catch { return null; }
}
let _pub;
export const pub = () => (_pub ||= createPublicClient({ chain: elysium, transport: http(ENV.rpc) }));
/** Verifies the tx pays at least the quote to payTo in the configured USDC, and that it was never used before. */
export async function verifyPayment(pay, expectedResource, params) {
  const txHash = pay?.payload?.txHash, quoteId = pay?.payload?.quoteId;
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash || "")) return { ok: false, error: "invalid_payment", message: "payload.txHash missing or malformed" };
  const q = await kv.get(`quote:${quoteId}`);
  if (!q) return { ok: false, error: "quote_expired", message: "Unknown or expired quote. Ask again for a fresh price." };
  if (q.resource !== expectedResource) return { ok: false, error: "quote_mismatch", message: "This quote was issued for another resource." };
  if (params && q.paramsHash !== sha256(params)) return { ok: false, error: "quote_mismatch", message: "Request body changed since the quote." };
  let rcpt;
  try { rcpt = await pub().getTransactionReceipt({ hash: txHash }); } catch { return { ok: false, pending: true, error: "payment_pending", message: "Transaction not found yet. Retry in a few seconds.", q }; }
  if (rcpt.status !== "success") return { ok: false, error: "payment_failed", message: "The transaction reverted." };
  let paid = 0n, from = null;
  for (const log of rcpt.logs) {
    if (log.address.toLowerCase() !== ENV.usdc) continue;
    try {
      const ev = decodeEventLog({ abi: ERC20, data: log.data, topics: log.topics });
      if (ev.eventName === "Transfer" && ev.args.to.toLowerCase() === ENV.payTo.toLowerCase()) { paid += ev.args.value; from = ev.args.from; }
    } catch {}
  }
  if (paid < BigInt(q.amount)) return { ok: false, error: "underpaid", message: `Transfer of ${fromUnits(paid)} USDC found, ${fromUnits(q.amount)} required.` };
  const fresh = await kv.setnx(`usedtx:${txHash.toLowerCase()}`, { quoteId, at: Date.now() });
  if (!fresh) return { ok: false, error: "payment_reused", message: "This transaction already paid for another request." };
  await kv.set(`quote:${quoteId}`, { ...q, paidBy: from, txHash }, 3600);
  return { ok: true, q, txHash, payer: from, paid: paid.toString(), block: Number(rcpt.blockNumber) };
}
export function paymentResponseHeader(res, v) {
  res.setHeader("x-payment-response", Buffer.from(JSON.stringify({ success: true, network: "elysium", transaction: v.txHash, payer: v.payer })).toString("base64"));
}

/* ------------------------------------------------------------------ signer: receipts on chain + refunds */
let _wallet;
const wallet = () => (_wallet ||= ENV.signerKey && ENV.rpc ? createWalletClient({ account: privateKeyToAccount(ENV.signerKey.startsWith("0x") ? ENV.signerKey : "0x" + ENV.signerKey), chain: elysium, transport: http(ENV.rpc) }) : null);
export async function anchorOnChain(hashHex) {
  const w = wallet(); if (!w) return null;
  try { return await w.sendTransaction({ to: w.account.address, value: 0n, data: "0x" + hashHex }); } catch (e) { return { error: String(e.shortMessage || e.message).slice(0, 200) }; }
}
export async function refundUsdc(to, units) {
  const w = wallet(); if (!w || BigInt(units) <= 0n) return null;
  try { return await w.sendTransaction({ to: getAddress(ENV.usdc), data: encodeFunctionData({ abi: ERC20, functionName: "transfer", args: [getAddress(to), BigInt(units)] }) }); }
  catch (e) { return { error: String(e.shortMessage || e.message).slice(0, 200) }; }
}

/* ------------------------------------------------------------------ receipts */
export async function writeReceipt(r) {
  const receipt = { receipt: id("rcpt"), network: "elysium", chainId: ENV.chainId, written_at: new Date().toISOString(), ...r };
  receipt.receipt_sha256 = sha256({ ...receipt });
  const tx = await anchorOnChain(receipt.receipt_sha256);
  if (typeof tx === "string") receipt.tx = tx; else if (tx && tx.error) receipt.anchor_error = tx.error;
  await kv.set(`receipt:${receipt.receipt}`, receipt);
  if (r.payer) await kv.lpush(`payer:${String(r.payer).toLowerCase()}`, { receipt: receipt.receipt, job: r.job || null, at: receipt.written_at });
  return receipt;
}

/* ------------------------------------------------------------------ owner signatures */
export async function verifyOwner(req, action, payer) {
  const sig = req.headers["x-signature"], ts = Number(req.headers["x-timestamp"]);
  if (!sig || !ts || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  try { return await verifyMessage({ address: getAddress(payer), message: `${action}:${ts}`, signature: sig }); } catch { return false; }
}

/* ------------------------------------------------------------------ GPU providers */
const LABELS = [
  [/B200/i, "B200"], [/H200/i, "H200"], [/H100.*(PCIE|PCIe|NVL)/i, "H100 PCIe"], [/H100/i, "H100"], [/MI300X/i, "MI300X"],
  [/A100.*(80|SXM4.*80)/i, "A100 80GB"], [/A100/i, "A100 40GB"], [/L40S/i, "L40S"], [/RTX.?6000.?Ada/i, "RTX 6000 Ada"],
  [/5090/i, "RTX 5090"], [/4090/i, "RTX 4090"], [/A10\b|A10G/i, "A10"], [/\bL4\b/i, "L4"], [/\bT4\b/i, "T4"], [/A6000/i, "RTX A6000"], [/3090/i, "RTX 3090"],
];
export const label = (name) => { for (const [re, l] of LABELS) if (re.test(name || "")) return l; return null; };
const memo = {};
async function cached(key, ttlSec, fn) {
  const now = Date.now();
  if (memo[key] && now - memo[key].t < ttlSec * 1000) return memo[key].v;
  if (kvReady()) { try { const v = await kv.get(`cache:${key}`); if (v) { memo[key] = { t: now, v }; return v; } } catch {} }
  const v = await fn();
  memo[key] = { t: now, v };
  if (kvReady()) { try { await kv.set(`cache:${key}`, v, ttlSec); } catch {} }
  return v;
}
async function vastOffers() {
  if (!ENV.vastKey) return [];
  const r = await fetch("https://console.vast.ai/api/v0/bundles/", {
    method: "POST", headers: { authorization: `Bearer ${ENV.vastKey}`, "content-type": "application/json" },
    body: JSON.stringify({ limit: 400, type: "on-demand", verified: { eq: true }, rentable: { eq: true }, rented: { eq: false }, order: [["dph_total", "asc"]] }),
  });
  if (!r.ok) throw new Error("vast " + r.status);
  const j = await r.json();
  return (j.offers || []).map((o) => ({
    provider: "vast", offer_id: String(o.id), cloud: "Vast.ai", gpu_name: o.gpu_name, gpu: label(o.gpu_name), num_gpus: o.num_gpus,
    vram_gb: Math.round((o.gpu_ram || 0) / 1024), regions: [o.geolocation || "unknown"], hourly_usd: +(o.dph_total / Math.max(1, o.num_gpus)).toFixed(4),
    total_hourly_usd: +Number(o.dph_total).toFixed(4), reliability: o.reliability2 ?? o.reliability ?? null, boot_min: 2, boot_max: 8, launchable: true,
  })).filter((o) => o.gpu);
}
async function runpodOffers() {
  if (!ENV.runpodKey) return [];
  const q = `query { gpuTypes { id displayName memoryInGb lowestPrice(input:{gpuCount:1}) { uninterruptablePrice } } }`;
  const r = await fetch(`https://api.runpod.io/graphql?api_key=${encodeURIComponent(ENV.runpodKey)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query: q }) });
  if (!r.ok) throw new Error("runpod " + r.status);
  const j = await r.json();
  return (j.data?.gpuTypes || []).filter((g) => g.lowestPrice?.uninterruptablePrice).map((g) => ({
    provider: "runpod", offer_id: g.id, cloud: "RunPod", gpu_name: g.displayName, gpu: label(g.displayName || g.id), num_gpus: 1, vram_gb: g.memoryInGb,
    regions: ["global"], hourly_usd: +g.lowestPrice.uninterruptablePrice, total_hourly_usd: +g.lowestPrice.uninterruptablePrice, boot_min: 1, boot_max: 5, launchable: false,
  })).filter((o) => o.gpu);
}
export const providersConfigured = () => [ENV.vastKey && "vast", ENV.runpodKey && "runpod"].filter(Boolean);
export async function liveOffers() {
  if (!providersConfigured().length) return { source: "none", offers: [], fetched_at: null, errors: [] };
  return cached("offers", 120, async () => {
    const errors = [];
    const parts = await Promise.all([vastOffers().catch((e) => (errors.push(String(e.message)), [])), runpodOffers().catch((e) => (errors.push(String(e.message)), []))]);
    const offers = parts.flat().map((o) => ({ ...o, our_usdc_per_hour: +(o.hourly_usd * (1 + ENV.margin)).toFixed(4) }));
    return { source: "live", offers, fetched_at: new Date().toISOString(), errors };
  });
}
export function aggregate(offers) {
  const by = {};
  for (const o of offers) (by[o.gpu] ||= []).push(o);
  return Object.entries(by).map(([gpu, list]) => {
    const p = list.map((o) => o.hourly_usd).sort((a, b) => a - b);
    return { label: gpu, gpu: list[0].gpu_name, vram: list[0].vram_gb, min: p[0], median: p[Math.floor(p.length / 2)], max: p[p.length - 1], providers: new Set(list.map((o) => o.cloud)).size, offers: list.length, provisional: false };
  }).sort((a, b) => b.min - a.min);
}

/* ------------------------------------------------------------------ Vast launch */
export async function vastLaunch(offerId, { image, env, disk = 40 }) {
  const r = await fetch(`https://console.vast.ai/api/v0/asks/${offerId}/`, {
    method: "PUT", headers: { authorization: `Bearer ${ENV.vastKey}`, "content-type": "application/json" },
    body: JSON.stringify({ client_id: "me", image: image || "pytorch/pytorch:latest", disk, env: env || {}, runtype: "ssh_direct ssh_proxy" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error("vast launch failed: " + (j.msg || j.error || r.status));
  return String(j.new_contract);
}
export async function vastInstance(instanceId) {
  const r = await fetch(`https://console.vast.ai/api/v0/instances/${instanceId}/`, { headers: { authorization: `Bearer ${ENV.vastKey}` } });
  if (!r.ok) return null;
  const j = await r.json(); return j.instances || j;
}
export async function vastDestroy(instanceId) {
  const r = await fetch(`https://console.vast.ai/api/v0/instances/${instanceId}/`, { method: "DELETE", headers: { authorization: `Bearer ${ENV.vastKey}` } });
  return r.ok;
}

/* ------------------------------------------------------------------ Groq models (hosted, pay per call) */
// USD per 1M tokens [input, output]. Edit to match Groq's current price list; Obsyd adds its margin on top.
export const GROQ_PRICES = {
  "llama-3.1-8b-instant": [0.05, 0.08],
  "llama-3.3-70b-versatile": [0.59, 0.79],
  "openai/gpt-oss-20b": [0.10, 0.50],
  "openai/gpt-oss-120b": [0.15, 0.75],
  "qwen/qwen3-32b": [0.29, 0.59],
  "moonshotai/kimi-k2-instruct": [1.0, 3.0],
};
export async function groqModels() {
  if (!ENV.groqKey) return [];
  return cached("groq-models", 600, async () => {
    const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { authorization: `Bearer ${ENV.groqKey}` } });
    if (!r.ok) throw new Error("groq " + r.status);
    const ids = ((await r.json()).data || []).map((m) => m.id);
    return Object.keys(GROQ_PRICES).filter((m) => ids.includes(m)).map((m) => ({ id: m, provider: "groq", usd_per_m_input: GROQ_PRICES[m][0], usd_per_m_output: GROQ_PRICES[m][1] }));
  });
}
export function priceCall(model, messages, maxTokens) {
  const [pin, pout] = GROQ_PRICES[model];
  const inTok = Math.ceil(JSON.stringify(messages).length / 3) + 50;
  return ((inTok * pin + maxTokens * pout) / 1e6) * (1 + ENV.margin);
}
export async function groqChat(model, messages, maxTokens) {
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST", headers: { authorization: `Bearer ${ENV.groqKey}`, "content-type": "application/json" },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0.6 }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || "groq " + r.status);
  return j;
}
