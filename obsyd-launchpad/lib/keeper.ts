import { createPublicClient, createWalletClient, formatEther, http, parseEther, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { launchpadAbi, solanaBridgeAbi } from "./abi";
import { robinhood } from "./config";
import { bytes32ToSolana, type Charity } from "./utils";

export const RELAY_API = "https://api.relay.link";
export const SOLANA_CHAIN_ID = 792703809; // identifiant de Solana chez Relay
export const SOLANA_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const SOLANA_SOL = "11111111111111111111111111111111"; // SOL natif chez Relay
const ZERO = "0x0000000000000000000000000000000000000000";
const ZERO32 = "0x0000000000000000000000000000000000000000000000000000000000000000";
const DEPOSIT_NATIVE = "0x49290c1c"; // depositNative(address,bytes32)
const GAS_UNITS_PER_PAYOUT = 200_000n; // envoi des dons + envoi Relay, large
const MAX_GAS_REFUND = 500_000_000_000_000n; // 0,0005 ETH, comme dans le contrat

type RelayQuote = {
  details?: {
    sender?: string;
    recipient?: string;
    currencyIn?: { amountUsd?: string };
    currencyOut?: { amount?: string; amountUsd?: string; currency?: { address?: string; chainId?: number } };
  };
  steps?: { id: string; kind: string; items?: { data?: { to?: string; data?: string; value?: string; chainId?: number } }[] }[];
  message?: string;
};

/** Demande un devis Relay (ETH sur Robinhood Chain → token sur Solana) et vérifie chaque champ important. */
export async function quoteAndVerify(opts: { bridge: `0x${string}`; depository: `0x${string}`; recipient: string; amount: bigint; token?: string }) {
  const token = opts.token || SOLANA_SOL;
  const res = await fetch(`${RELAY_API}/quote`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      user: opts.bridge,
      originChainId: robinhood.id,
      destinationChainId: SOLANA_CHAIN_ID,
      originCurrency: ZERO,
      destinationCurrency: token,
      recipient: opts.recipient,
      amount: opts.amount.toString(),
      tradeType: "EXACT_INPUT",
    }),
  });
  const q = (await res.json()) as RelayQuote;
  if (!res.ok) throw new Error(`Relay quote failed: ${q.message || res.status}`);

  const d = q.details;
  if (!d || d.recipient !== opts.recipient) throw new Error("Relay quote: wrong recipient");
  if (d.sender?.toLowerCase() !== opts.bridge.toLowerCase()) throw new Error("Relay quote: wrong sender");
  if (d.currencyOut?.currency?.address !== token || d.currencyOut?.currency?.chainId !== SOLANA_CHAIN_ID) {
    throw new Error("Relay quote: wrong output token");
  }
  const usdIn = Number(d.currencyIn?.amountUsd || 0);
  const usdOut = Number(d.currencyOut?.amountUsd || 0);
  if (!(usdIn > 0) || usdOut < usdIn * 0.95) throw new Error(`Relay quote: too much lost in fees ($${usdIn} → $${usdOut})`);

  if (!q.steps || q.steps.length !== 1 || q.steps[0].items?.length !== 1) throw new Error("Relay quote: unexpected steps");
  const tx = q.steps[0].items![0].data!;
  if (tx.chainId !== robinhood.id) throw new Error("Relay quote: wrong chain");
  if (tx.to?.toLowerCase() !== opts.depository.toLowerCase()) throw new Error("Relay quote: unexpected deposit contract");
  if (BigInt(tx.value || "0") !== opts.amount) throw new Error("Relay quote: wrong amount");
  const data = (tx.data || "").toLowerCase();
  if (!data.startsWith(DEPOSIT_NATIVE) || data.length !== 2 + 8 + 64 * 2) throw new Error("Relay quote: unexpected call");
  const depositor = `0x${data.slice(10 + 24, 10 + 64)}`;
  if (depositor !== opts.bridge.toLowerCase()) throw new Error("Relay quote: wrong depositor");
  const relayId = `0x${data.slice(10 + 64)}` as Hex;
  return { relayId, usdIn, usdOut, amountOut: d.currencyOut?.amount };
}

export type KeeperResult = { released: string[]; bridged: string[]; skipped: string[]; errors: string[] };

/** Une passe du keeper : envoie les dons gardés, puis transfère vers Solana ce qui attend dans le bridge. */
export async function runKeeper(): Promise<KeeperResult> {
  const out: KeeperResult = { released: [], bridged: [], skipped: [], errors: [] };
  const launchpad = process.env.NEXT_PUBLIC_LAUNCHPAD_ADDRESS as `0x${string}` | undefined;
  const pk = process.env.OPERATOR_PRIVATE_KEY as Hex | undefined;
  if (!launchpad) throw new Error("NEXT_PUBLIC_LAUNCHPAD_ADDRESS is not set");
  if (!pk) throw new Error("OPERATOR_PRIVATE_KEY is not set");
  const min = parseEther(process.env.MIN_BRIDGE_ETH || "0.01");
  const token = process.env.SOLANA_PAYOUT_TOKEN || SOLANA_SOL;

  const transport = http(process.env.NEXT_PUBLIC_RPC_URL || robinhood.rpcUrls.default.http[0]);
  const pub = createPublicClient({ chain: robinhood, transport });
  const account = privateKeyToAccount(pk.startsWith("0x") ? pk : (`0x${pk}` as Hex));
  const wallet = createWalletClient({ chain: robinhood, transport, account });

  const charities = (await pub.readContract({ address: launchpad, abi: launchpadAbi, functionName: "getCharities" })) as unknown as Charity[];
  const bridge = (await pub.readContract({ address: launchpad, abi: launchpadAbi, functionName: "bridge" })) as `0x${string}`;

  // 1) dons gardés dans le launchpad → destination (wallet direct ou file du bridge)
  for (let i = 0; i < charities.length; i++) {
    const c = charities[i];
    const hasWallet = c.wallet !== ZERO;
    const hasSolana = c.solana !== ZERO32 && bridge !== ZERO;
    if (c.held === 0n || (!hasWallet && !hasSolana)) continue;
    if (!hasWallet && c.held < min) {
      out.skipped.push(`${c.name}: ${formatEther(c.held)} ETH held, waiting for ${formatEther(min)} ETH`);
      continue;
    }
    try {
      const { request } = await pub.simulateContract({ address: launchpad, abi: launchpadAbi, functionName: "releaseDonations", args: [BigInt(i)], account });
      const hash = await wallet.writeContract(request);
      await pub.waitForTransactionReceipt({ hash });
      out.released.push(`${c.name}: ${formatEther(c.held)} ETH (${hash})`);
    } catch (e) {
      out.errors.push(`${c.name} release: ${(e as Error).message.split("\n")[0]}`);
    }
  }

  // 2) file du bridge → Solana via Relay
  if (bridge === ZERO) return out;
  const depository = (await pub.readContract({ address: bridge, abi: solanaBridgeAbi, functionName: "depository" })) as `0x${string}`;
  const recipients = [...new Set(charities.filter((c) => c.solana !== ZERO32).map((c) => c.solana))];
  for (const r of recipients) {
    const name = charities.find((c) => c.solana === r)?.name || r;
    const owed = (await pub.readContract({ address: bridge, abi: solanaBridgeAbi, functionName: "owed", args: [r] })) as bigint;
    if (owed === 0n) continue;
    if (owed < min) {
      out.skipped.push(`${name}: ${formatEther(owed)} ETH in bridge, waiting for ${formatEther(min)} ETH`);
      continue;
    }
    try {
      const sol = bytes32ToSolana(r);
      // remboursement du gas du keeper (envoi des dons + envoi Relay), pris sur les dons et plafonné par le contrat
      const gasPrice = await pub.getGasPrice();
      let refund = (gasPrice * GAS_UNITS_PER_PAYOUT * 3n) / 2n;
      const cap = owed / 100n < MAX_GAS_REFUND ? owed / 100n : MAX_GAS_REFUND;
      if (refund > cap) refund = cap;
      const toSend = owed - refund;
      const q = await quoteAndVerify({ bridge, depository, recipient: sol, amount: toSend, token });
      const { request } = await pub.simulateContract({ address: bridge, abi: solanaBridgeAbi, functionName: "execute", args: [r, owed, q.relayId, refund], account });
      const hash = await wallet.writeContract(request);
      await pub.waitForTransactionReceipt({ hash });
      out.bridged.push(`${name}: ${formatEther(toSend)} ETH → ~$${q.usdOut.toFixed(2)} on Solana ${sol}, gas refund ${formatEther(refund)} ETH (${hash})`);
    } catch (e) {
      out.errors.push(`${name} bridge: ${(e as Error).message.split("\n")[0]}`);
    }
  }
  return out;
}
