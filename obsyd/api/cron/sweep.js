import { send, fail, kv } from "../_lib.js";
import { syncJob } from "../v1/jobs/_job.js";
// GET /api/cron/sweep — stops jobs whose time is up and writes their receipts.
// Call it every 5 minutes (Vercel Cron on Pro, or a free external cron) with ?key=CRON_SECRET.
export default async function handler(req, res) {
  if (!process.env.CRON_SECRET || (req.query.key !== process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`)) return fail(res, 401, "unauthorized", "Bad key.");
  const ids = [...new Set(await kv.lrange("jobs:active", 0, 199))];
  const out = [];
  for (const id of ids) { const j = await kv.get(`job:${id}`); if (j) out.push((await syncJob(j)).status); }
  send(res, 200, { checked: ids.length, statuses: out }, "no-store");
}
