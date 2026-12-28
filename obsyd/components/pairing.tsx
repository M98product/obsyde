import { LOGO_PATH } from "@/lib/logo";

// The idea of the site in one drawing: a dev coin in the middle, the projects of the dev around it,
// and every trade on a project passing through the dev coin.
const PROJECTS = [[92, 86, 30, "first project"], [428, 70, 24, "second"], [470, 250, 34, "third"], [372, 392, 22, "fourth"], [78, 330, 27, "next one"]] as const;
const C = [262, 226];

export function Pairing() {
  return (
    <svg className="pairing" viewBox="0 0 540 450" role="img" aria-label="A dev coin in the middle, with five projects around it. Each project is linked to the dev coin: every trade on a project is made in the dev coin.">
      {PROJECTS.map(([x, y, r], i) => (
        <g key={i}>
          <path id={`wire${i}`} className="wire" d={`M${x} ${y} Q ${(x + C[0]) / 2 + (i % 2 ? 26 : -26)} ${(y + C[1]) / 2 + (i % 2 ? -18 : 18)} ${C[0]} ${C[1]}`} />
          <circle className="pulse" r="4"><animateMotion dur={`${3.4 + i * 0.7}s`} begin={`-${i * 0.9}s`} repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".4 0 .6 1"><mpath href={`#wire${i}`} /></animateMotion></circle>
          <circle className="project" cx={x} cy={y} r={r} />
          <path className="star" transform={`translate(${x} ${y}) scale(${r / 30})`} d="M0-9 2.4-2.6 9-1.6 4 3 5.4 9.6 0 6-5.4 9.6-4 3-9-1.6-2.4-2.6Z" />
        </g>
      ))}
      <circle className="halo" cx={C[0]} cy={C[1]} r="104" />
      <circle className="devcoin" cx={C[0]} cy={C[1]} r="78" />
      <path className="devmark" fillRule="evenodd" transform={`translate(${C[0] - 50} ${C[1] - 50})`} d={LOGO_PATH} />
      <text className="cap" x={C[0]} y={C[1] + 126} textAnchor="middle">the dev coin</text>
      <text className="cap small" x={PROJECTS[2][0] - 4} y={PROJECTS[2][1] + 58} textAnchor="middle">a project, paired with it</text>
    </svg>
  );
}
