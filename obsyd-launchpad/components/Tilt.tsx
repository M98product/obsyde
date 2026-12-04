"use client";
import { useRef } from "react";

/** Panel avec reflet lumineux qui suit la souris. */
export default function Tilt({
  children,
  className = "",
  max = 9,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  max?: number;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  function move(e: React.MouseEvent) {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    void max;
    el.style.setProperty("--gx", `${x * 100}%`);
    el.style.setProperty("--gy", `${y * 100}%`);
  }
  function leave() {
    /* rien : effet de reflet uniquement, comme Mirror */
  }
  return (
    <div ref={ref} className={`tilt ${className}`} style={style} onMouseMove={move} onMouseLeave={leave}>
      <div className="glare" />
      {children}
    </div>
  );
}
