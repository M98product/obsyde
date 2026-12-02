import { send, fail, preflight, liveOffers, aggregate } from "../_lib.js";
// GET /api/v1/gpus?q=h100 — price range per GPU type from live provider offers.
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  try {
    const live = await liveOffers();
    if (live.source !== "live" || !live.offers.length) return send(res, 200, { source: "none", gpus: [], message: "No GPU provider key configured (VAST_API_KEY or RUNPOD_API_KEY)." }, "s-maxage=60");
    const q = String(req.query.q || "").toLowerCase();
    const gpus = aggregate(live.offers).filter((g) => !q || (g.label + " " + g.gpu).toLowerCase().includes(q));
    send(res, 200, { source: "live", fetched_at: live.fetched_at, gpus, errors: live.errors }, "s-maxage=60, stale-while-revalidate=300");
  } catch (e) { fail(res, 502, "upstream_error", String(e.message)); }
}
