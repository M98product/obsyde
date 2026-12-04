/** Lignes argentées du hero, avec un reflet qui glisse une fois au chargement. */
export default function Edges() {
  return (
    <svg className="edges" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="edge-l" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".55" stopColor="#c9c9cf" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity=".05" />
        </linearGradient>
        <linearGradient id="edge-r" x1="1" x2="0" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".55" stopColor="#c9c9cf" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity=".05" />
        </linearGradient>
      </defs>
      <path className="edge-line" stroke="url(#edge-l)" d="M0 510 L210 510 L290 390 L400 390" />
      <path className="edge-step" stroke="url(#edge-l)" d="M0 560 L170 560 L250 440 L360 440" />
      <path className="edge-line" stroke="url(#edge-r)" d="M1000 510 L790 510 L710 390 L600 390" />
      <path className="edge-step" stroke="url(#edge-r)" d="M1000 560 L830 560 L750 440 L640 440" />
      <path className="edge-glint" d="M0 510 L210 510 L290 390 L400 390" />
      <path className="edge-glint late" d="M1000 510 L790 510 L710 390 L600 390" />
    </svg>
  );
}
