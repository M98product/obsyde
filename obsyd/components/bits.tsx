"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LOGO_PATH } from "@/lib/logo";
import { cut } from "@/lib/client";

export const Mark = ({ size = 28, className = "" }: { size?: number; className?: string }) => (
  <svg className={className} width={size} height={size} viewBox="-4 -4 108 108" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d={LOGO_PATH} /></svg>
);

const PATHS: Record<string, ReactNode> = {
  x: <path fill="currentColor" stroke="none" d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43Z" />,
  wallet: <><path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h11.5v3" /><rect x="3.5" y="8" width="17" height="11" rx="2.5" /><path d="M16.5 13.5h.01" /></>,
  copy: <><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 5.5h-8a2 2 0 0 0-2 2v8" /></>,
  out: <path d="M9 6h9v9M18 6 7 17" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  search: <><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.66 0l3-3A4 4 0 0 0 13 5.34l-1 1" /><path d="M14 10a4 4 0 0 0-5.66 0l-3 3A4 4 0 0 0 11 18.66l1-1" /></>,
  down: <path d="m6 9 6 6 6-6" />,
  right: <path d="m9 6 6 6-6 6" />,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" /></>,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />,
  image: <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9.5" cy="9.5" r="1.5" /><path d="m5 17 4.5-4.5 3 3L15 13l4 4" /></>,
  home: <path fill="currentColor" d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1Z" />,
  trophy: <><path fill="currentColor" d="M8 4h8v6a4 4 0 0 1-8 0Z" /><path d="M8 6H4.5c0 3 1.5 5 3.5 5M16 6h3.5c0 3-1.5 5-3.5 5M12 14v4M8.5 20h7" /></>,
  launch: <><path fill="currentColor" d="M4 19 9.5 8h5L20 19Z" /><path d="M12 5V2.5M7.5 5.5 6 4M16.5 5.5 18 4" /></>,
  dash: <path strokeWidth="3.4" d="M5.5 19v-6M12 19V6M18.5 19v-9" />,
  fees: <><path fill="currentColor" d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3Z" /></>,
  pie: <><path fill="currentColor" d="M11 5a8 8 0 1 0 8 8h-8Z" /><path fill="currentColor" d="M14.5 3v6.5H21A6.5 6.5 0 0 0 14.5 3Z" /></>,
  sound: <><path fill="currentColor" d="M5 9.5h3L12.5 6v12L8 14.5H5Z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /></>,
  mute: <><path fill="currentColor" d="M5 9.5h3L12.5 6v12L8 14.5H5Z" /><path d="m16 10 4 4M20 10l-4 4" /></>,
  refresh: <><path d="M19 12a7 7 0 1 1-2.05-4.95" /><path d="M19 5v4h-4" /></>,
};
export const Ico = ({ k, size = 16 }: { k: string; size?: number }) => (
  <svg className="ico" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[k]}</svg>
);

/** The picture of a coin; its first letter when the picture does not load. */
export function Pic({ src, name, size = 40, round = false }: { src?: string | null; name: string; size?: number; round?: boolean }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  return (
    <span className={"pic" + (round ? " round" : "")} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src && !bad ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : <b>{(name || "?").replace(/^[@$]/, "").slice(0, 1).toUpperCase()}</b>}
    </span>
  );
}

export function Copy({ text, label, children }: { text: string; label?: string; children?: ReactNode }) {
  const [done, setDone] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <button type="button" className="copy" aria-label={label ?? "Copy the address"} onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); clearTimeout(t.current); t.current = setTimeout(() => setDone(false), 1400); } catch {} }}>
      {children ?? cut(text)}<Ico k={done ? "check" : "copy"} size={14} /><span className="sr" role="status">{done ? "Copied" : ""}</span>
    </button>
  );
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null, key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key); document.body.style.overflow = "hidden"; box.current?.focus();
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = ""; was?.focus?.(); };
  }, [onClose]);
  return (
    <div className="veil" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={"sheet" + (wide ? " wide" : "")} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <button type="button" className="shut" onClick={onClose} aria-label="Close"><Ico k="close" /></button>
        {children}
      </div>
    </div>
  );
}

export const Bar = ({ value, label }: { value: number; label?: string }) => (
  <span className="bar" role="img" aria-label={label ?? `${Math.round(value * 100)}% of the curve sold`}><i style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} /></span>
);
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><Mark size={44} /><h2>{title}</h2>{children}</div>;
export const Bones = ({ n = 4 }: { n?: number }) => <div className="bones" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} style={{ width: `${88 - (i * 17) % 40}%` }} />)}</div>;
