"use client";
import { charityMeta } from "@/lib/charities";
import { explorer } from "@/lib/config";
import { useDonationWallet } from "@/lib/hooks";
import { ZERO32, bytes32ToSolana, charityStatus, fmtEth, fmtUsd, short, type Charity } from "@/lib/utils";
import { formatEther } from "viem";

export function CharityLogo({ name, id = 0, size = 56 }: { name: string; id?: number; size?: number }) {
  const m = charityMeta(name, id);
  if (m.logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="c-logo" src={m.logo} alt={name} style={{ width: size, height: size }} />;
  }
  return (
    <span className="c-logo" style={{ width: size, height: size, fontSize: size * 0.34, background: `linear-gradient(135deg, ${m.from}, ${m.to})` }}>
      {m.initials}
    </span>
  );
}

export default function CharityCard({
  c,
  id,
  coins,
  ethUsd,
  action,
}: {
  c: Charity;
  id: number;
  coins?: number;
  ethUsd?: number;
  action?: React.ReactNode;
}) {
  const m = charityMeta(c.name, id);
  const dw = useDonationWallet();
  const st = charityStatus(c, dw);
  const sol = c.solana !== ZERO32 ? bytes32ToSolana(c.solana) : "";
  return (
    <article className="c-card" id={`charity-${id}`}>
      <div
        className={`c-banner${m.banner ? " has-img" : ""}`}
        style={{
          background: m.banner
            ? `url("${m.banner}") center / cover no-repeat, linear-gradient(120deg, ${m.from}, ${m.to})`
            : `linear-gradient(120deg, ${m.from}, ${m.to})`,
        }}
      >
        <span className="c-cat">{m.category}</span>
      </div>
      <div className="c-body">
        <div className="c-head">
          <CharityLogo name={c.name} id={id} />
          {c.website && (
            <a className="soc" href={c.website} target="_blank" rel="noreferrer" title="Website">↗</a>
          )}
        </div>
        <h3>{c.name}</h3>
        {m.ein && <div className="dim" style={{ fontSize: "0.8rem", marginTop: 2 }}>EIN {m.ein} · US registered nonprofit</div>}
        {m.about && <p className="c-about">{m.about}</p>}
        <div className="c-stats">
          <div>
            <dt>Donated</dt>
            <dd className="up">{ethUsd ? fmtUsd(Number(formatEther(c.donated)) * ethUsd) : `${fmtEth(c.donated, 5)} ETH`}</dd>
          </div>
          {coins !== undefined && (
            <div>
              <dt>Coins</dt>
              <dd>{coins}</dd>
            </div>
          )}
          {st !== "collected" && (
            <div>
              <dt>Waiting</dt>
              <dd>{fmtEth(c.held, 5)} ETH</dd>
            </div>
          )}
        </div>
        <div className="c-foot">
          {st === "collected" && (
            <span className="pay sol" title="Collected in the Obsyd donation wallet, then forwarded to the charity's Solana address">
              <span className="dot" />
              <a href={explorer(`address/${c.wallet}`)} target="_blank" rel="noreferrer">Collected</a>
              {sol && <> · forwarded to <a href={`https://solscan.io/account/${sol}`} target="_blank" rel="noreferrer">{short(sol)}</a></>}
            </span>
          )}
          {st === "live" && <span className="pay live"><span className="dot" />Paid live · {short(c.wallet)}</span>}
          {st === "solana" && <span className="pay sol"><span className="dot" />Paid in SOL · {short(bytes32ToSolana(c.solana))}</span>}
          {st === "pending" && <span className="pay">Held on-chain until connected</span>}
          {action}
        </div>
      </div>
    </article>
  );
}
