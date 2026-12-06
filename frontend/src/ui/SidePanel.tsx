// Sag yan panel standardi: genislik surukle (cihazda saklanir, tum sayfalarda ayni),
// kenardaki dugme ac/kapa. Kullanim: kapsayiciya `{...panel.props}` + `position: relative`,
// icine `<SideEdge panel={panel} />`; kapali iken kapsayici `data-side="closed"`.

import { useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";
import { useStored } from "../lib/stored";
import { Icon } from "./icons";
import s from "./SidePanel.module.css";

const DEFAULT_W = 400;
const MIN_W = 300;
const MAX_W = 640;
const clamp = (w: number) => Math.min(MAX_W, Math.max(MIN_W, Math.round(w)));

// Dar ekranda panel yana dizilmez: varsayilan KAPALI, dugmeyle icerigin ustune acilir ("sheet").
const NARROW = "(max-width: 1000px)";
const narrowQuery = () => window.matchMedia(NARROW);
function useNarrow(): boolean {
  return useSyncExternalStore(
    (fn) => { const m = narrowQuery(); m.addEventListener("change", fn); return () => m.removeEventListener("change", fn); },
    () => narrowQuery().matches,
    () => false,
  );
}

export function useSidePanel(key = "side", defaultWidth = DEFAULT_W) {
  const [w, setW] = useStored(`${key}.width`, defaultWidth);
  const [stored, setStored] = useStored(`${key}.open`, true);
  const [sheet, setSheet] = useState(false);
  const narrow = useNarrow();
  const width = clamp(w);
  const open = narrow ? sheet : stored;
  return {
    width, defaultWidth, setWidth: (v: number) => setW(clamp(v)), open, narrow, setOpen: narrow ? setSheet : setStored,
    props: {
      "data-side": narrow ? (sheet ? "sheet" : "closed") : stored ? "open" : "closed",
      style: { "--side-w": `min(${width}px, 42%)` } as CSSProperties,
    },
  };
}
export type SidePanel = ReturnType<typeof useSidePanel>;

/** Dar ekranda panelin acma dugmesi: sayfanin kendi baslik satirina (breadcrumb / sayfa basligi) konur. */
export function SideToggle({ panel, label = "Yan panel" }: { panel: SidePanel; label?: string }) {
  if (!panel.narrow) return null;
  return (
    <button type="button" className={s.toggleBtn} aria-expanded={panel.open} aria-label={`${label} aç`}
      onClick={() => panel.setOpen(!panel.open)}>
      <Icon name="panel" size={16} />
    </button>
  );
}

export function SideEdge({ panel, label = "Yan panel", offset = 0 }: { panel: SidePanel; label?: string; offset?: number }) {
  const drag = useRef<{ x: number; w: number } | null>(null);
  const start = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset["drag"] = "true";
    drag.current = { x: e.clientX, w: panel.width };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d !== null) panel.setWidth(d.w + d.x - e.clientX);
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    delete e.currentTarget.dataset["drag"];
  };
  if (panel.narrow) {
    return (
      <>
        {panel.open && <div className={s.backdrop} onClick={() => panel.setOpen(false)} aria-hidden="true" />}
        {panel.open && (
          <button type="button" className={s.fab} aria-label={`${label} kapat`} onClick={() => panel.setOpen(false)}>
            <Icon name="panel" size={18} />
          </button>
        )}
      </>
    );
  }
  return (
    <div className={s.edge} data-open={panel.open} style={{ right: `calc(${panel.open ? "var(--side-w)" : "0px"} + ${offset}px)` }}>
      {panel.open && (
        <div className={s.grip} role="separator" aria-orientation="vertical" aria-label={`${label} genişliği`}
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onDoubleClick={() => panel.setWidth(panel.defaultWidth)} />
      )}
      <button type="button" className={s.toggle} aria-expanded={panel.open}
        aria-label={panel.open ? `${label} kapat` : `${label} aç`} onClick={() => panel.setOpen(!panel.open)}>
        <Icon name="panel" size={14} />
      </button>
    </div>
  );
}
