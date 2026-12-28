"use client";
import { useLive } from "@/components/app";
import { Bones, Copy, Ico } from "@/components/bits";

type Status = { storage: { kind: string; durable: boolean; works: boolean }; rpc: { ok: boolean; ms?: number; error?: string; public: boolean }; x: { on: boolean; secret: boolean; callback: string }; session: { stable: boolean; own: boolean }; pump: { pairs: boolean; ownFee: boolean; holders: boolean } | null; site: string };
const Row = ({ ok, warn, title, children }: { ok: boolean; warn?: boolean; title: string; children: React.ReactNode }) => (
  <li className={ok ? (warn ? "warnrow" : "ok") : "bad"}><i>{ok && !warn ? <Ico k="check" size={14} /> : <Ico k="info" size={14} />}</i><div><h3>{title}</h3>{children}</div></li>
);
export default function Setup() {
  const { data, error } = useLive<Status>("/api/status", 0);
  return (
    <div className="page narrow">
      <header className="pagehead"><div><h1>Site status</h1><p>What is switched on. For whoever runs this site; nothing secret is shown.</p></div></header>
      {!data ? (error ? <p className="warn"><Ico k="info" />{error}</p> : <Bones n={5} />) : (
        <ul className="checks">
          <Row ok={data.storage.durable && data.storage.works} title="Storage"><p>{data.storage.durable ? (data.storage.works ? `Devs and coins are kept in ${{ blob: "Vercel Blob", redis: "Upstash Redis", file: "a folder on this server (.data)" }[data.storage.kind]}.` : "A store is connected but it refused a write. Check its token.") : "No storage is connected: the site would forget its devs, so launching is switched off. In Vercel, open Storage, create a Blob store (or Upstash Redis), connect it to this project and redeploy."}</p></Row>
          <Row ok={data.rpc.ok} warn={data.rpc.public} title="Solana"><p>{data.rpc.ok ? (data.rpc.public ? `It answers (${data.rpc.ms} ms), through the public address of Solana, which is slow and limits requests. Set SOLANA_RPC_URL (or HELIUS_API_KEY) to your own before real traffic.` : `Your own RPC answers in ${data.rpc.ms} ms.`) : `Solana does not answer: ${data.rpc.error}. Set SOLANA_RPC_URL to an RPC address of your own.`}</p></Row>
          <Row ok warn={!data.x.on || !data.x.secret} title="X sign-in">{data.x.on ? <p>Switched on: a dev coin needs an X account, one coin per account.{!data.x.secret && " No X_CLIENT_SECRET is set: fine for an app of the “public client” kind only."}</p> : <p>Switched off. Until it is on, a dev coin only needs a wallet (one per wallet), and dev pages show “X not connected”. To switch it on, create an app on developer.x.com with OAuth 2.0, then set X_CLIENT_ID and X_CLIENT_SECRET.</p>}<p className="row">Callback address to give X: <Copy text={data.x.callback}>{data.x.callback}</Copy></p></Row>
          <Row ok={data.session.stable} warn={!data.session.own} title="Sessions"><p>{data.session.stable ? (data.session.own ? "Signed with your SESSION_SECRET." : "Signed with a key drawn from this project’s other secrets. Set SESSION_SECRET to choose your own.") : "No stable key: people are signed out whenever the server restarts. Set SESSION_SECRET to any long random text."}</p></Row>
          {data.pump && <Row ok={data.pump.pairs} title="pump.fun"><p>{data.pump.pairs ? "Coins paired with coins are open, so projects can be paired with dev coins." : "pump.fun has switched off coins paired with coins for now: dev coins can be made, projects cannot."} {data.pump.ownFee ? "Devs can choose their fee on projects." : "The creator fee follows pump.fun’s schedule."} {data.pump.holders ? "Fees can go to holders." : ""}</p></Row>}
        </ul>
      )}
    </div>
  );
}
