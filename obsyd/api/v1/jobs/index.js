import { ENV, send, fail, preflight, body, liveOffers, paymentsReady, paymentsMissing, createQuote, send402, readPaymentHeader, verifyPayment, paymentResponseHeader, writeReceipt, vastLaunch, refundUsdc, kv, id } from "../../_lib.js";
// POST /api/v1/jobs  body: { gpu, count, hours, max_usd, image, env }
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method === "GET") {
    const payer = String(req.query.payer || "").toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(payer)) return fail(res, 400, "invalid_field", "payer must be an address", { field: "payer" });
    return send(res, 200, { receipts: await kv.lrange(`payer:${payer}`, 0, 99) }, "no-store");
  }
  if (req.method !== "POST") return fail(res, 405, "method_not_allowed", "Use POST.");
  if (!ENV.vastKey) return fail(res, 503, "not_configured", "GPU launching needs VAST_API_KEY. Nothing was charged.");
  if (!paymentsReady()) return fail(res, 503, "payments_not_configured", "Payments are not configured yet.", { missing: paymentsMissing() });
  const b = await body(req);
  const gpu = String(b.gpu || ""), count = [1, 2, 4, 8].includes(Number(b.count)) ? Number(b.count) : 1;
  const hours = Number(b.hours), maxUsd = Number(b.max_usd || Infinity);
  if (!gpu) return fail(res, 400, "invalid_field", "gpu is required", { field: "gpu" });
  if (!(hours >= 0.1 && hours <= 168)) return fail(res, 400, "invalid_field", "hours must be between 0.1 and 168", { field: "hours" });
  const params = { gpu, count, hours, max_usd: b.max_usd ?? null, image: b.image || null, env: b.env || null };
  const resource = "/v1/jobs";
  const pay = readPaymentHeader(req);
  if (!pay) {
    const live = await liveOffers();
    const fit = live.offers.filter((o) => o.launchable && o.gpu.toLowerCase() === gpu.toLowerCase() && o.num_gpus === count).sort((a, b2) => a.total_hourly_usd - b2.total_hourly_usd);
    if (!fit.length) return fail(res, 409, "no_offer", `No cloud offers ${count}x ${gpu} right now. Nothing was charged.`);
    const o = fit[0], perHour = o.total_hourly_usd * (1 + ENV.margin), usd = perHour * hours;
    if (usd > maxUsd) return fail(res, 409, "no_offer", `Cheapest fit costs ${usd.toFixed(2)} USD, above max_usd. Nothing was charged.`);
    const q = await createQuote({ resource, usd, params, meta: { cloud: o.cloud, offer_id: o.offer_id, region: o.regions[0], cloud_usd_per_hour: o.total_hourly_usd, our_usd_per_hour: +perHour.toFixed(4), total_usd: +usd.toFixed(4) } });
    return send402(res, q, `${count}x ${gpu} · ${hours} h · ${o.cloud} $${o.total_hourly_usd.toFixed(3)}/h + ${Math.round(ENV.margin * 100)}%`);
  }
  const v = await verifyPayment(pay, resource, params);
  if (!v.ok) { if (v.pending) return send402(res, v.q, "payment pending", v.error, v.message); return fail(res, 402, v.error, v.message); }
  paymentResponseHeader(res, v);
  const jobId = id("job"), m = v.q.meta;
  try {
    const inst = await vastLaunch(m.offer_id, { image: params.image, env: params.env });
    const job = { job: jobId, status: "booting", payer: v.payer, gpu, count, hours, provider: "vast", cloud: m.cloud, region: m.region, instance: inst,
      paid_units: v.paid, payment_tx: v.txHash, cloud_usd_per_hour: m.cloud_usd_per_hour, our_usd_per_hour: m.our_usd_per_hour, created: Date.now(), started_at: null, ends_at: null, receipt: null };
    await kv.set(`job:${jobId}`, job);
    await kv.lpush("jobs:active", jobId);
    send(res, 200, { job: jobId, status: "booting", gpu, count, cloud: m.cloud, region: m.region, paid_usdc: (Number(v.paid) / 1e6).toFixed(6), payment_tx: v.txHash, boot_eta_s: 180, ssh: null, receipt: null });
  } catch (e) {
    const refund = await refundUsdc(v.payer, v.paid);
    const receipt = await writeReceipt({ kind: "job_failed", job: jobId, payer: v.payer, gpu, count, payment_tx: v.txHash, paid_usdc: (Number(v.paid) / 1e6).toFixed(6), refund_tx: typeof refund === "string" ? refund : null, refund_due_usdc: typeof refund === "string" ? "0" : (Number(v.paid) / 1e6).toFixed(6), error: String(e.message).slice(0, 200) });
    fail(res, 502, "launch_failed", String(e.message), { receipt: receipt.receipt });
  }
}
