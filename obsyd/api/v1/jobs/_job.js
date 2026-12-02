import { kv, vastInstance, vastDestroy, writeReceipt, refundUsdc, fromUnits } from "../../_lib.js";
const pub = (j) => ({ job: j.job, status: j.status, gpu: j.gpu, count: j.count, cloud: j.cloud, region: j.region, started_at: j.started_at && new Date(j.started_at).toISOString(), ends_at: j.ends_at && new Date(j.ends_at).toISOString(), seconds_used: j.seconds_used || (j.started_at ? Math.round((Math.min(Date.now(), j.ends_at) - j.started_at) / 1000) : 0), ssh: j.ssh || null, http: j.http || null, payer: j.payer, payment_tx: j.payment_tx, receipt: j.receipt });
export async function finishJob(j, reason) {
  if (j.status === "done" || j.status === "failed") return j;
  await vastDestroy(j.instance).catch(() => {});
  const now = Date.now();
  const secs = j.started_at ? Math.max(0, Math.round((Math.min(now, j.ends_at) - j.started_at) / 1000)) : 0;
  const paid = BigInt(j.paid_units), total = BigInt(Math.round(j.hours * 3600));
  const used = BigInt(Math.min(secs, Number(total)));
  const refundUnits = total > 0n ? paid - (paid * used) / total : 0n;
  const rtx = await refundUsdc(j.payer, refundUnits);
  const receipt = await writeReceipt({ kind: "gpu_job", job: j.job, payer: j.payer, gpu: j.gpu, count: j.count, cloud: j.cloud, region: j.region, seconds: secs, cloud_usd_per_hour: j.cloud_usd_per_hour, paid_usdc: fromUnits(paid), refunded_usdc: typeof rtx === "string" ? fromUnits(refundUnits) : "0", refund_due_usdc: typeof rtx === "string" ? "0" : fromUnits(refundUnits), refund_tx: typeof rtx === "string" ? rtx : null, payment_tx: j.payment_tx, output_sha256: j.output_sha256 || null, ended: reason });
  Object.assign(j, { status: "done", seconds_used: secs, receipt: receipt.receipt, ended_at: now });
  await kv.set(`job:${j.job}`, j);
  return j;
}
export async function syncJob(j) {
  if (j.status === "done" || j.status === "failed") return pub(j);
  const inst = await vastInstance(j.instance).catch(() => null);
  if (inst && inst.actual_status === "running" && !j.started_at) {
    j.started_at = Date.now(); j.ends_at = j.started_at + j.hours * 3600 * 1000; j.status = "running";
  }
  if (inst && inst.ssh_host) { j.ssh = `ssh -p ${inst.ssh_port} root@${inst.ssh_host}`; }
  if (j.status === "booting" && Date.now() - j.created > 20 * 60 * 1000) return pub(await finishJob(j, "boot_timeout"));
  if (j.ends_at && Date.now() >= j.ends_at) return pub(await finishJob(j, "time_up"));
  await kv.set(`job:${j.job}`, j);
  return pub(j);
}
export { pub };
