import { send, fail, preflight, kv, verifyOwner } from "../../../_lib.js";
import { finishJob, pub } from "../_job.js";
// POST /api/v1/jobs/{id}/stop — signed by the paying wallet:
// headers X-Timestamp: <unix s>, X-Signature: personal_sign("stop:<job id>:<unix s>")
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  if (req.method !== "POST") return fail(res, 405, "method_not_allowed", "Use POST.");
  const job = await kv.get(`job:${req.query.id}`);
  if (!job) return fail(res, 404, "not_found", "Unknown job.");
  if (!(await verifyOwner(req, `stop:${job.job}`, job.payer))) return fail(res, 403, "not_owner", "Signature is not from the paying wallet.");
  send(res, 200, pub(await finishJob(job, "stopped_by_owner")), "no-store");
}
