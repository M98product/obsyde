import { ENV, send, preflight, kvReady, paymentsMissing, providersConfigured } from "./_lib.js";
import { isAddress, getAddress } from "viem";
// GET /api/status — what is configured. Never returns a secret.
export default async function handler(req, res) {
  if (preflight(req, res)) return;
  send(res, 200, {
    ok: true, service: "obsyd", version: 1,
    network: { name: "elysium", chainId: ENV.chainId, usdc: ENV.usdc, payTo: isAddress(ENV.payTo) ? getAddress(ENV.payTo) : null, walletRpc: ENV.walletRpc || null, explorer: ENV.explorer || null },
    features: {
      payments: paymentsMissing().length === 0, missing_for_payments: paymentsMissing(),
      models: Boolean(ENV.groqKey), gpu_prices: providersConfigured().length > 0, gpu_launch: Boolean(ENV.vastKey),
      providers: providersConfigured(), receipts_store: kvReady(), receipts_on_chain: Boolean(ENV.signerKey && ENV.rpc), refunds: Boolean(ENV.signerKey && ENV.rpc),
    },
    margin: ENV.margin,
  }, "no-store");
}
