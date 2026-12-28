// A pretend Solana node and a pretend pump.fun picture store, for trying the site on a computer without
// touching the real chain. It keeps accounts in memory, laid out exactly as pump.fun lays them out
// (they are written with the SDK's own encoder), and "creates" a coin when a launch is sent to it.
//   node tests/mock-chain.cjs            → listens on http://127.0.0.1:8899
const http = require("node:http");
const BN = require("bn.js");
const { Connection, PublicKey, Keypair, VersionedTransaction } = require("@solana/web3.js");
const sdk = require("@pump-fun/pump-sdk");
const bs58 = require("bs58").default ?? require("bs58");

const PORT = Number(process.env.MOCK_PORT || 8899), dummy = new Connection("http://127.0.0.1:1");
const pump = sdk.getPumpProgram(dummy), fees = sdk.getPumpFeeProgram(dummy);
const T22 = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"), SYSTEM = PublicKey.default;
const key = () => Keypair.generate().publicKey;

/** A value of nothing for any type of an IDL. */
function zero(idl, t) {
  if (typeof t === "string") return t === "bool" ? false : t === "pubkey" ? PublicKey.default : t === "string" ? "" : /^[ui](64|128)$/.test(t) ? new BN(0) : 0;
  if (t.array) return Array.from({ length: t.array[1] }, () => zero(idl, t.array[0]));
  if (t.vec) return []; if (t.option) return null;
  if (t.defined) { const d = idl.types.find((x) => x.name === t.defined.name).type; return Object.fromEntries(d.fields.map((f) => [f.name, zero(idl, f.type)])); }
  throw new Error("type " + JSON.stringify(t));
}
const blank = (program, name) => zero(program.idl, { defined: { name } });
// anchor's own encoder stops at 1,000 bytes, and Global is longer
const enc = (program, name, v) => { const c = program.coder.accounts, buf = Buffer.alloc(8192), n = c.accountLayouts.get(name).layout.encode(v, buf); return Buffer.concat([Buffer.from(c.accountDiscriminator(name)), buf.subarray(0, n)]); };

const accounts = new Map(); // address → { lamports, owner, data }
const put = (k, owner, data, lamports = 2_000_000) => accounts.set(k.toBase58(), { lamports, owner, data });
const sigs = new Map(), mints = new Map(), pictures = new Map(); let height = 1000;

const feeTo = key();
const global = { ...blank(pump, "global"), initialized: true, authority: key(), feeRecipient: feeTo, initialVirtualTokenReserves: new BN("1073000000000000"), initialVirtualSolReserves: new BN("30000000000"), initialVirtualQuoteReserves: new BN("30000000000"), initialRealTokenReserves: new BN("793100000000000"), tokenTotalSupply: new BN("1000000000000000"), feeBasisPoints: new BN(95), creatorFeeBasisPoints: new BN(30), enableMigrate: true, createV2Enabled: true, feeRecipients: Array.from({ length: 7 }, () => feeTo), reservedFeeRecipient: feeTo, reservedFeeRecipients: Array.from({ length: 7 }, () => feeTo), buybackFeeRecipients: Array.from({ length: 8 }, () => feeTo), creatorFeeConfigurable: true, maxConfigurableCreatorFeeBps: new BN(500), isHolderRewardEnabled: true, holderRewardClaimAuthority: key(), maxCurveDepth: 2 };
put(sdk.GLOBAL_PDA, sdk.PUMP_PROGRAM_ID, enc(pump, "global", global));
const flat = { lpFeeBps: new BN(0), protocolFeeBps: new BN(95), creatorFeeBps: new BN(30) };
const padded = (b, n) => Buffer.concat([b, Buffer.alloc(Math.max(0, n - b.length))]);
put(sdk.PUMP_FEE_CONFIG_PDA, sdk.PUMP_FEE_PROGRAM_ID, padded(enc(fees, "feeConfig", { ...blank(fees, "feeConfig"), admin: key(), flatFees: flat, exoticFlatFees: flat, feeTiers: [{ marketCapLamportsThreshold: new BN(0), fees: flat }], stableFeeTiers: [{ marketCapLamportsThreshold: new BN(0), fees: flat }] }), sdk.FEE_CONFIG_CURRENT_SIZE));

/** A coin as it stands after `sold` of its curve was bought (0 to 1). */
function addCoin(mint, creator, quote, sold = 0, opts = {}) {
  const m = Buffer.alloc(82); m.writeUInt32LE(0, 0); m.writeBigUInt64LE(1000000000000000n, 36); m[44] = 6; m[45] = 1;
  put(mint, T22, m);
  const vt0 = 1073000000, real0 = 793100000, out = real0 * sold, vq0 = quote ? 2.4e8 : 30, k = vt0 * vq0, vt = vt0 - out, vq = k / vt, unit = quote ? 1e6 : 1e9;
  const curve = { ...blank(pump, "bondingCurve"), virtualTokenReserves: new BN(Math.round(vt * 1e6).toString()), virtualQuoteReserves: new BN(Math.round(vq * unit).toString()), realTokenReserves: new BN(Math.round((real0 - out) * 1e6).toString()), realQuoteReserves: new BN(Math.round((vq - vq0) * unit).toString()), tokenTotalSupply: new BN("1000000000000000"), creator, quoteMint: quote ?? PublicKey.default, depth: quote ? 1 : 0, initialVirtualQuoteReserves: new BN(Math.round(vq0 * unit).toString()), creatorFeeBps: new BN(opts.feeBps ?? 0), creatorFee: new BN(Math.round((opts.unswept ?? 0) * unit).toString()), complete: sold >= 1 };
  put(sdk.bondingCurvePda(mint), sdk.PUMP_PROGRAM_ID, enc(pump, "bondingCurve", curve)); mints.set(mint.toBase58(), { creator: creator.toBase58(), quote: quote?.toBase58() ?? null });
}

const info = (k) => { const a = accounts.get(k); return a ? { lamports: a.lamports, owner: a.owner.toBase58(), data: [a.data.toString("base64"), "base64"], executable: false, rentEpoch: 0, space: a.data.length } : null; };
const ctx = (value) => ({ context: { slot: height, apiVersion: "2.3.0" }, value });
const WALLET = 5_000_000_000;

const methods = {
  getVersion: () => ({ "solana-core": "2.3.0", "feature-set": 1 }), getHealth: () => "ok", getSlot: () => height, getBlockHeight: () => height, getEpochInfo: () => ({ epoch: 700, slotIndex: 1, slotsInEpoch: 432000, absoluteSlot: height, blockHeight: height }),
  getLatestBlockhash: () => ctx({ blockhash: key().toBase58(), lastValidBlockHeight: height + 150 }),
  getBalance: ([k]) => ctx(accounts.get(k)?.lamports ?? WALLET),
  getMinimumBalanceForRentExemption: ([n]) => 890880 + n * 6960,
  getAccountInfo: ([k]) => ctx(info(k)), getMultipleAccounts: ([ks]) => ctx(ks.map(info)),
  getTokenAccountBalance: () => ctx({ amount: "25000000000000", decimals: 6, uiAmount: 25000000, uiAmountString: "25000000" }),
  simulateTransaction: ([, o]) => ctx({ err: null, logs: ["Program log: Instruction: CreateV2"], unitsConsumed: 180000, accounts: (o?.accounts?.addresses ?? []).map(() => ({ lamports: WALLET - 21_500_000, owner: SYSTEM.toBase58(), data: ["", "base64"], executable: false, rentEpoch: 0 })), returnData: null }),
  sendTransaction: ([raw]) => {
    const tx = VersionedTransaction.deserialize(Buffer.from(raw, "base64")), keys = tx.message.staticAccountKeys, n = tx.message.header.numRequiredSignatures;
    if (tx.signatures.slice(0, n).some((s) => s.every((b) => b === 0))) throw { code: -32002, message: "Transaction signature verification failure" };
    const sig = bs58.encode(tx.signatures[0]); sigs.set(sig, true); height += 2;
    if (n === 2) { const quote = keys.find((k, i) => i > 1 && mints.has(k.toBase58())); addCoin(keys[1], keys[0], quote ?? null, 0); console.log("[mock] coin", keys[1].toBase58(), quote ? "paired with " + quote.toBase58() : "paired with SOL"); }
    return sig;
  },
  getSignatureStatuses: ([list]) => ctx(list.map((s) => (sigs.has(s) ? { slot: height, confirmations: 3, err: null, status: { Ok: null }, confirmationStatus: "confirmed" } : null))),
};

// A few coins that are already there, to look at: MOCK_SEED=wallet makes that wallet their dev.
if (process.env.MOCK_SEED) {
  const [wallet, dev, ...projects] = process.env.MOCK_SEED.split(",").map((s) => new PublicKey(s));
  addCoin(dev, wallet, null, 0.62, { unswept: 0.41 }); projects.forEach((p, i) => addCoin(p, wallet, dev, [0.35, 0.08, 1][i % 3], { feeBps: 100, unswept: [182000, 12500, 0][i % 3] }));
}

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAGElEQVR4nGP8z8Dwn4EIwESMolGF1FMIAD2cAg5V1tWgAAAAAElFTkSuQmCC", "base64");
http.createServer((req, res) => {
  const chunks = []; req.on("data", (c) => chunks.push(c)); req.on("end", () => {
    const send = (code, body, type = "application/json") => { res.writeHead(code, { "content-type": type, "access-control-allow-origin": "*" }); res.end(body); };
    if (req.url.startsWith("/img/")) return send(200, pictures.get(req.url.slice(5)) ?? PNG, "image/png");
    if (req.url.startsWith("/ipfs")) { // keeps the picture that came in the form, and gives its address back
      const raw = Buffer.concat(chunks), at = raw.indexOf('name="file"'), from = at < 0 ? -1 : raw.indexOf("\r\n\r\n", at) + 4, edge = "\r\n--" + (/boundary=(.+)$/.exec(req.headers["content-type"] ?? "")?.[1] ?? ""), to = from < 4 ? -1 : raw.indexOf(edge, from), id = String(pictures.size + 1);
      if (to > from) pictures.set(id, raw.subarray(from, to));
      return send(200, JSON.stringify({ metadataUri: `http://127.0.0.1:${PORT}/meta/${id}.json`, metadata: { image: `http://127.0.0.1:${PORT}/img/${id}` } }));
    }
    if (req.url.startsWith("/set")) { // moves a coin along its curve: { mint, sold, unswept }
      const j = JSON.parse(Buffer.concat(chunks).toString()), m = mints.get(j.mint); if (!m) return send(404, "{}");
      addCoin(new PublicKey(j.mint), new PublicKey(m.creator), m.quote ? new PublicKey(m.quote) : null, j.sold ?? 0, { unswept: j.unswept, feeBps: j.feeBps }); return send(200, "{}");
    }
    if (req.url.startsWith("/price")) return send(200, JSON.stringify({ solana: { usd: 148.2 } }));
    let b; try { b = JSON.parse(Buffer.concat(chunks).toString()); } catch { return send(400, "{}"); }
    const one = (q) => { const f = methods[q.method]; if (!f) { console.log("[mock] no method", q.method); return { jsonrpc: "2.0", id: q.id, error: { code: -32601, message: "Method not found: " + q.method } }; } try { return { jsonrpc: "2.0", id: q.id, result: f(q.params ?? []) }; } catch (e) { return { jsonrpc: "2.0", id: q.id, error: e.code ? e : { code: -32000, message: String(e.message ?? e) } }; } };
    send(200, JSON.stringify(Array.isArray(b) ? b.map(one) : one(b)));
  });
}).listen(PORT, "127.0.0.1", () => console.log(`[mock] pretend Solana on http://127.0.0.1:${PORT}`));
