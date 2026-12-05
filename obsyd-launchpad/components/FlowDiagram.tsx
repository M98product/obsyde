/** Schéma du parcours de l'argent sur Obsyd (accueil). */
export default function FlowDiagram({ charityPct, creatorPct, platformPct }: { charityPct: string; creatorPct: string; platformPct?: string }) {
  const Node = ({ x, y, w, h, title, sub, tone }: { x: number; y: number; w: number; h: number; title: string; sub: string; tone?: "accent" | "violet" | "sky" }) => (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="12" className={`fd-box${tone ? " " + tone : ""}`} />
      <line x1={x + w * 0.15} x2={x + w * 0.85} y1={y} y2={y} className="fd-shine" />
      <text x={x + 18} y={y + 31} className="fd-title">{title}</text>
      <text x={x + 18} y={y + 54} className="fd-sub">{sub}</text>
    </g>
  );
  return (
    <figure className="flow">
      <svg viewBox="0 0 1060 420" role="img" aria-label="How money moves on Obsyd: a trade pays a fee split between the charity and the creator, and the rest goes into the bonding curve, which moves to Uniswap when full.">
        <defs>
          <marker id="fd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="#9d9da5" />
          </marker>
        </defs>

        {/* liens */}
        <path className="fd-link" d="M230 210 L300 210" markerEnd="url(#fd-arrow)" />
        <path className="fd-link" d="M500 195 C 540 195, 540 95, 578 95" markerEnd="url(#fd-arrow)" />
        <path className="fd-link" d="M500 225 C 540 225, 540 325, 578 325" markerEnd="url(#fd-arrow)" />
        <path className="fd-link up" d="M778 80 C 810 80, 810 45, 838 45" markerEnd="url(#fd-arrow)" />
        <path className="fd-link" d="M778 110 C 810 110, 810 145, 838 145" markerEnd="url(#fd-arrow)" />
        <path className="fd-link" d="M778 325 L838 325" markerEnd="url(#fd-arrow)" />

        {/* flux animé */}
        <path className="fd-flow" d="M230 210 L300 210" />
        <path className="fd-flow" d="M500 195 C 540 195, 540 95, 578 95" />
        <path className="fd-flow up" d="M778 80 C 810 80, 810 45, 838 45" />
        <path className="fd-flow" d="M500 225 C 540 225, 540 325, 578 325" style={{ animationDelay: "0.6s" }} />

        <Node x={30} y={170} w={200} h={80} title="1. You trade" sub="Buy or sell any coin" />
        <Node x={300} y={170} w={200} h={80} title="2. The trade" sub="Priced by the bonding curve" />
        <Node x={580} y={55} w={198} h={80} title="3. Trading fee" sub="0.5% to 2%, set by creator" />
        <Node x={580} y={285} w={198} h={80} title="3. Bonding curve" sub="Fills up to ~4.25 ETH" tone="sky" />
        <Node x={840} y={5} w={200} h={80} title={`Charity · ${charityPct}`} sub="Collected, sent in SOL" tone="accent" />
        <Node x={840} y={105} w={200} h={80} title={`Creator · ${creatorPct}`} sub="Rewards, claim any time" tone="violet" />
        <Node x={840} y={285} w={200} h={80} title="4. Uniswap V2" sub="Liquidity added, LP burned" tone="sky" />

        <text x="840" y="215" className="fd-note">{platformPct ? `Platform · ${platformPct}` : "Platform takes 0%"}</text>
        <text x="580" y="400" className="fd-note">Percentages are shares of the fee. The charity share is fixed for each coin at launch.</text>
      </svg>
    </figure>
  );
}
