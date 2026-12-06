// Arayuz kipi: basit / gelismis (spec/18). Yalniz GORUNUM — yetki degil: gizlenen
// alan API'de aynen durur, yetkiyi kapsamlar belirler. Kip yuzey secer: masaustu
// saglayiciyi kurar; saglayici olmayan yuz (mobil, testler) gelismis gorur.

import { createContext, useContext, type ReactNode } from "react";
import { useStored } from "./stored";

export type UiMode = "simple" | "advanced";

const Mode = createContext<UiMode>("advanced");

/** Kisinin secimi; cihaza ozel (tema gibi). Secmemis kisi basit acar. */
export const useUiModePref = () => useStored<UiMode>("mode", "simple");

export function UiModeProvider({ children, mode }: { children: ReactNode; mode?: UiMode }) {
  const [pref] = useUiModePref();
  return <Mode.Provider value={mode ?? pref}>{children}</Mode.Provider>;
}

/** Gelismis kipte true. Kural: deger tasiyan filtre basit kipte de gorunur
 *  (`adv || active`) — gizli filtre listeyi sessizce daraltmasin. */
export const useAdvanced = () => useContext(Mode) === "advanced";
