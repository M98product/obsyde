import { send, fail, preflight, groqModels, ENV } from "../_lib.js";
// GET /api/v1/models — hosted models, priced per call (estimate shown in the 402).
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  try {
    const models = await groqModels();
    send(res, 200, { source: models.length ? "live" : "none", margin: ENV.margin, models, message: models.length ? undefined : "GROQ_API_KEY not configured." }, "s-maxage=300");
  } catch (e) { fail(res, 502, "upstream_error", String(e.message)); }
}
