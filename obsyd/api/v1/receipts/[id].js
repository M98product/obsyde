import { send, fail, preflight, kv, ENV } from "../../_lib.js";
// GET /api/v1/receipts/{id}
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  const r = await kv.get(`receipt:${req.query.id}`);
  if (!r) return fail(res, 404, "not_found", "Unknown receipt.");
  send(res, 200, { ...r, explorer: ENV.explorer ? { payment: `${ENV.explorer}/tx/${r.payment_tx}`, receipt: r.tx ? `${ENV.explorer}/tx/${r.tx}` : null } : null }, "s-maxage=60");
}
