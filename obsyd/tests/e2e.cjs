// Walks through the site the way a dev would, against the pretend chain (mock-chain.cjs):
// sign in with a wallet, create a dev coin, launch a project paired with it, read fees and wallets.
//   1. node tests/mock-chain.cjs
//   2. SOLANA_RPC_URL=http://127.0.0.1:8899 NODE_OPTIONS="--require ./tests/fake-net.cjs" npm run dev
//   3. node tests/e2e.cjs            (SITE=http://localhost:3000 by default)
const assert = require("node:assert/strict");
const nacl = require("tweetnacl"), bs58 = require("bs58").default ?? require("bs58");
const { Keypair, VersionedTransaction } = require("@solana/web3.js");
const SITE = process.env.SITE || "http://localhost:3000", PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAGElEQVR4nGP8z8Dwn4EIwESMolGF1FMIAD2cAg5V1tWgAAAAAElFTkSuQmCC";

function client(kp) {
  let cookie = "";
  const call = async (path, data) => {
    const r = await fetch(SITE + path, { method: data === undefined ? "GET" : "POST", headers: { cookie, ...(data === undefined ? {} : { "content-type": "application/json" }) }, body: data === undefined ? undefined : JSON.stringify(data) });
    for (const c of r.headers.getSetCookie?.() ?? []) { const [pair] = c.split(";"), name = pair.split("=")[0]; cookie = cookie.split("; ").filter((x) => x && !x.startsWith(name + "=")).concat(pair.endsWith("=") ? [] : [pair]).join("; "); }
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };
  const signIn = async () => { const w = kp.publicKey.toBase58(), n = await call(`/api/auth/nonce?wallet=${w}`); return call("/api/auth/wallet", { token: n.token, signature: bs58.encode(nacl.sign.detached(new TextEncoder().encode(n.message), kp.secretKey)) }); };
  const signTx = (b64) => { const tx = VersionedTransaction.deserialize(Buffer.from(b64, "base64")); tx.sign([kp]); return Buffer.from(tx.serialize()).toString("base64"); };
  return { call, signIn, signTx, wallet: kp.publicKey.toBase58() };
}
const step = (name) => console.log("  ok  " + name);

(async () => {
  const dev = client(Keypair.generate()), other = client(Keypair.generate());

  let r = await dev.call("/api/me"); assert.equal(r.wallet, null); step("a visitor is nobody");
  r = await dev.call("/api/launch/meta", { kind: "dev", name: "x", symbol: "X", image: PNG }); assert.equal(r.status, 401); step("launching needs the wallet");
  r = await dev.call("/api/auth/wallet", { token: (await dev.call(`/api/auth/nonce?wallet=${dev.wallet}`)).token, signature: bs58.encode(nacl.sign.detached(Buffer.from("something else"), Keypair.generate().secretKey)) }); assert.equal(r.status, 401); step("a signature from another key is refused");
  r = await dev.signIn(); assert.equal(r.wallet, dev.wallet); assert.equal(r.coin, null); step("wallet signed in");

  r = await dev.call("/api/launch/meta", { kind: "project", name: "Too early", symbol: "EARLY", image: PNG }); assert.equal(r.status, 409); assert.equal(r.need, "dev"); step("a project is refused before the dev coin");
  r = await dev.call("/api/launch/meta", { kind: "dev", name: "", symbol: "X", image: PNG }); assert.equal(r.field, "name"); step("a coin needs a name");

  const meta = await dev.call("/api/launch/meta", { kind: "dev", name: "Ada the dev", symbol: "ada", image: PNG }); assert.ok(meta.meta, JSON.stringify(meta));
  let q = await dev.call("/api/launch/prepare", { meta: meta.meta }); assert.ok(q.tx, JSON.stringify(q)); assert.equal(q.kind, "dev"); assert.equal(q.symbol, "ada"); assert.ok(q.cost.total > 0); step(`dev coin worked out: the wallet pays ${q.cost.total.toFixed(5)} SOL`);
  r = await other.signIn(); r = await other.call("/api/launch/send", { ticket: q.ticket, tx: dev.signTx(q.tx) }); assert.equal(r.status, 403); step("another wallet cannot send this launch");
  r = await dev.call("/api/launch/send", { ticket: q.ticket, tx: q.tx }); assert.equal(r.status, 400); step("an unsigned launch is refused");
  r = await dev.call("/api/launch/send", { ticket: q.ticket, tx: dev.signTx(q.tx) }); assert.equal(r.mint, q.mint, JSON.stringify(r)); assert.equal(r.coin.kind, "dev"); step("dev coin is live: " + r.mint);
  const devMint = r.mint;
  r = await dev.call("/api/me"); assert.equal(r.coin.mint, devMint); step("the site knows the dev coin of this wallet");
  r = await dev.call("/api/launch/meta", { kind: "dev", name: "Second", symbol: "TWO", image: PNG }); assert.equal(r.status, 409); step("a second dev coin is refused");

  const m2 = await dev.call("/api/launch/meta", { kind: "project", name: "First project", symbol: "ONE", image: PNG, web: "example.org" }); assert.ok(m2.meta, JSON.stringify(m2));
  q = await dev.call("/api/launch/prepare", { meta: m2.meta, feeBps: 80 }); assert.ok(q.tx, JSON.stringify(q)); assert.equal(q.pair.mint, devMint); assert.equal(q.feeBps, 80);
  const tx = VersionedTransaction.deserialize(Buffer.from(q.tx, "base64")); assert.ok(tx.message.staticAccountKeys.some((k) => k.toBase58() === devMint)); step("the project's transaction is paired with the dev coin");
  r = await dev.call("/api/launch/send", { ticket: q.ticket, tx: dev.signTx(q.tx) }); assert.equal(r.coin.quote, devMint, JSON.stringify(r)); step("project is live, paired with it: " + r.mint);
  const project = r.mint;

  r = await dev.call("/api/launch/buy", { mint: devMint, amount: 0.5 }); assert.ok(r.tx && r.coins > 1e6, JSON.stringify(r)); step(`a first buy of 0.5 SOL gives about ${Math.round(r.coins).toLocaleString("en-US")} coins`);
  let sent = await dev.call("/api/tx/send", { txs: [dev.signTx(r.tx)] }); assert.equal(sent.sigs.length, 1, JSON.stringify(sent)); step("first buy sent");
  r = await dev.call("/api/launch/buy", { mint: project, amount: 1000000 }); assert.ok(r.tx && r.coins > 0, JSON.stringify(r)); step(`a first buy of the project, paid with 1M dev coins, gives about ${Math.round(r.coins).toLocaleString("en-US")} coins`);
  r = await other.call("/api/launch/buy", { mint: devMint, amount: 0.5 }); assert.equal(r.status, 403); step("only its dev gets the first buy here");

  r = await dev.call("/api/devs"); const me = r.devs.find((d) => d.wallet === dev.wallet); assert.ok(me && me.coin.mint === devMint && me.projects.length === 1); assert.ok(me.coin.mcapSol > 27 && me.coin.mcapSol < 29, "a new coin is worth about 28 SOL: " + me.coin.mcapSol); assert.ok(me.projects[0].mcapSol > 0); step(`leaderboard: dev coin at ${me.coin.mcapSol.toFixed(2)} SOL, project at ${me.projects[0].mcapSol.toFixed(2)} SOL`);
  r = await dev.call(`/api/dev/${dev.wallet}`); assert.equal(r.dev.projects[0].mint, project); step("dev page");
  r = await dev.call("/api/dev/nobody"); assert.equal(r.status, 404); step("an unknown dev is a 404");

  r = await dev.call("/api/fees"); assert.equal(r.coins.length, 2, JSON.stringify(r)); assert.equal(r.coins.find((c) => c.mint === project).paidIn, "ada"); step("fees, coin by coin");
  r = await dev.call("/api/fees/claim", {}); assert.ok(r.txs?.length >= 1, JSON.stringify(r)); sent = await dev.call("/api/tx/send", { txs: r.txs.map(dev.signTx) }); assert.equal(sent.sigs.length, r.txs.length, JSON.stringify(sent)); step(`claim built and sent (${r.txs.length} transaction${r.txs.length > 1 ? "s" : ""})`);
  r = await other.call("/api/tx/send", { txs: [dev.signTx((await dev.call("/api/fees/claim", {})).txs[0])] }); assert.equal(r.status, 403); step("nobody can send another wallet's transaction");

  r = await dev.call("/api/wallets", { wallets: [other.wallet, "not an address"] }); assert.equal(r.wallets.length, 2); assert.equal(r.coins.length, 2); step("wallets read");
  r = await dev.call(`/api/portfolio?wallet=${other.wallet}`); assert.ok(Array.isArray(r.held)); step("portfolio read");
  r = await other.call("/api/link", { mint: devMint }); assert.ok(r.status >= 400); step("a coin cannot be linked by a wallet that did not create it");
  r = await dev.call("/api/status"); assert.ok(r.storage.durable && r.rpc.ok); step("site status");
  r = await dev.call("/api/auth/logout", {}); assert.equal(r.wallet, null); r = await dev.call("/api/fees"); assert.equal(r.status, 401); step("signed out");
  console.log("\nAll of it works against the pretend chain.");
})().catch((e) => { console.error("\nFAILED:", e.message); process.exit(1); });
