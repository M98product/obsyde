import { ENV, send, fail, preflight, body, GROQ_PRICES, priceCall, groqChat, paymentsReady, paymentsMissing, createQuote, send402, readPaymentHeader, verifyPayment, paymentResponseHeader, writeReceipt, sha256, refundUsdc } from "../../_lib.js";
// POST /api/v1/run/{model}  body: { messages:[...] | prompt:"...", max_tokens }
// 1st call → 402 with the price.  2nd call with X-PAYMENT → runs the model, returns output + receipt.
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== "POST") return fail(res, 405, "method_not_allowed", "Use POST.");
  const model = decodeURIComponent(String(req.query.model || "")).replace(/~/g, "/");
  if (!GROQ_PRICES[model]) return fail(res, 404, "not_found", `Unknown model. Try one of: ${Object.keys(GROQ_PRICES).join(", ")} (use ~ instead of / in the URL).`);
  if (!ENV.groqKey) return fail(res, 503, "not_configured", "GROQ_API_KEY is not set.");
  if (!paymentsReady()) return fail(res, 503, "payments_not_configured", "Payments are not configured yet.", { missing: paymentsMissing() });
  const b = await body(req);
  const messages = Array.isArray(b.messages) ? b.messages : b.prompt ? [{ role: "user", content: String(b.prompt) }] : null;
  if (!messages) return fail(res, 400, "invalid_field", "Send messages[] or prompt.", { field: "messages" });
  const max_tokens = Math.min(4096, Math.max(16, Number(b.max_tokens || 512)));
  const params = { model, messages, max_tokens };
  const resource = `/v1/run/${model}`;
  const pay = readPaymentHeader(req);
  if (!pay) {
    const usd = priceCall(model, messages, max_tokens);
    const q = await createQuote({ resource, usd, params, meta: { model, max_tokens } });
    return send402(res, q, `${model} · up to ${max_tokens} output tokens · Groq price + ${Math.round(ENV.margin * 100)}%`);
  }
  const v = await verifyPayment(pay, resource, params);
  if (!v.ok) {
    if (v.pending) return send402(res, v.q, "payment pending", v.error, v.message);
    return fail(res, 402, v.error, v.message);
  }
  paymentResponseHeader(res, v);
  try {
    const out = await groqChat(model, messages, max_tokens);
    const text = out.choices?.[0]?.message?.content ?? "";
    const receipt = await writeReceipt({ kind: "model_call", model, provider: "groq", payer: v.payer, paid_usdc: (Number(v.paid) / 1e6).toFixed(6), payment_tx: v.txHash, usage: out.usage || null, output_sha256: sha256(text) });
    send(res, 200, { id: out.id, model, output: text, usage: out.usage, receipt: receipt.receipt, receipt_tx: receipt.tx || null });
  } catch (e) {
    const refund = await refundUsdc(v.payer, v.paid);
    const receipt = await writeReceipt({ kind: "model_call_failed", model, payer: v.payer, paid_usdc: (Number(v.paid) / 1e6).toFixed(6), payment_tx: v.txHash, refund_tx: typeof refund === "string" ? refund : null, refund_due_usdc: typeof refund === "string" ? "0" : (Number(v.paid) / 1e6).toFixed(6), error: String(e.message).slice(0, 200) });
    fail(res, 502, "model_error", String(e.message), { receipt: receipt.receipt });
  }
}
