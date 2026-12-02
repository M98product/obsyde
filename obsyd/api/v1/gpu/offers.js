import { send, fail, preflight, liveOffers } from "../../_lib.js";
// GET /api/v1/gpu/offers?gpu=H100&max_usd_per_hour=3&limit=50
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  try {
    const live = await liveOffers();
    if (live.source !== "live") return send(res, 200, { source: "none", offers: [], message: "No GPU provider key configured." }, "s-maxage=60");
    const gpu = String(req.query.gpu || "").toLowerCase(), max = Number(req.query.max_usd_per_hour || Infinity), lim = Math.min(500, Number(req.query.limit || 100));
    const offers = live.offers.filter((o) => (!gpu || o.gpu.toLowerCase() === gpu) && o.our_usdc_per_hour <= max).sort((a, b) => a.hourly_usd - b.hourly_usd).slice(0, lim);
    send(res, 200, { source: "live", fetched_at: live.fetched_at, offers }, "s-maxage=60, stale-while-revalidate=300");
  } catch (e) { fail(res, 502, "upstream_error", String(e.message)); }
}
