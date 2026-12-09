// Sohbet arka plani: cihaza ozel tercih (Ayarlar > Gorunum). Doodle varsayilan;
// diger secenekler yalniz token rengi. Renk Chat'te ve Sohbetlerim'in
// yan/ust panellerinde ayni degiskenden (`--wall`) okunur.

import type { CSSProperties } from "react";
import { useStored } from "../../lib/stored";

export const WALLS = [
  { key: "doodle", label: "Doodle", color: "var(--bg)" },
  { key: "plain", label: "Düz", color: "var(--panel)" },
  { key: "violet", label: "Mor", color: "var(--acc-bg)" },
  { key: "green", label: "Yeşil", color: "var(--ok-bg)" },
  { key: "blue", label: "Mavi", color: "var(--info-bg)" },
  { key: "amber", label: "Sarı", color: "var(--warn-bg)" },
  { key: "red", label: "Kırmızı", color: "var(--err-bg)" },
] as const;
export type WallKey = (typeof WALLS)[number]["key"];

export function useWall() {
  const [key, setKey] = useStored<WallKey>("chat.wall", "doodle");
  const wall = WALLS.find((w) => w.key === key) ?? WALLS[0];
  return {
    key: wall.key,
    setKey,
    /** Kapsayiciya konur: `--wall` alt agacta gecerli. */
    style: { "--wall": wall.color } as CSSProperties,
  };
}
