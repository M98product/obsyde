import { send, fail, preflight, kv } from "../../_lib.js";
import { syncJob } from "./_job.js";
// GET /api/v1/jobs/{id} — status, access, receipt.
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  const job = await kv.get(`job:${req.query.id}`);
  if (!job) return fail(res, 404, "not_found", "Unknown job.");
  const j = await syncJob(job);
  send(res, 200, j, "no-store");
}
