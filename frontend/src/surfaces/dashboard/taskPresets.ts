// Gorevler hazir gorunumleri: yalniz GORUNUR filtre cipleri doldurur (adrese yazilir),
// sunucuda gizli sorgu yok. Gorunum "etkin" yalniz cipler birebir eslesince sayilir.
// Cok degerli alanlar virgulle (`status=open,pending`), sunucuda VEYA'lanir.

import type { RecordQuery } from "../../api/hooks";
import { toIsoDay } from "../../lib/labels";

export const PRESETS = [
  { value: "all", label: "Hepsi" },
  { value: "week", label: "Bu hafta" },
  { value: "mine", label: "Görevlerim" },
  { value: "overdue", label: "Geciken" },
  { value: "unassigned", label: "Atanmamış" },
] as const;
export type PresetKey = (typeof PRESETS)[number]["value"];
/** Basit kipte gorunen hazir gorunumler (spec/18); digerleri cip olarak yine kurulabilir. */
export const SIMPLE_PRESETS: readonly PresetKey[] = ["all", "mine", "overdue"];

/** Kapatilmamis her durum. */
export const OPEN_STATUSES = "open,in_progress,pending";

const day = (d: Date, plus: number) => toIsoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus));

/** Haftanin pazartesisinden pazarina (TR haftasi). */
export function weekRange(now: Date): { due_from: string; due_to: string } {
  const sinceMonday = (now.getDay() + 6) % 7;
  return { due_from: day(now, -sinceMonday), due_to: day(now, 6 - sinceMonday) };
}

export function presetQuery(key: PresetKey, now = new Date()): RecordQuery {
  switch (key) {
    // Kapatilmamis kayitlar (icindeki eylemler dahil).
    case "all": return { status: OPEN_STATUSES };
    // Son tarihi bu hafta olan: kapali ya da acik hepsi (durum cipi bos).
    case "week": return weekRange(now);
    // Sorumlusu ben olan YA DA acik eylemi bende olan, kapatilmamis kayitlar.
    case "mine": return { person: "me", status: OPEN_STATUSES };
    // Kapatilmamis ve son tarihi (kaydin ya da acik eyleminin) gecmis olanlar.
    case "overdue": return { status: OPEN_STATUSES, due_to: day(now, -1) };
    // Sorumlusu olmayan, kapatilmamis.
    case "unassigned": return { person: "none", status: OPEN_STATUSES };
  }
}

/** Gorunumu belirleyen alanlar; arama ve siralama gorunumden bagimsiz. */
const SHAPING = ["kind", "status", "priority", "team", "person", "node", "pillar", "due_from", "due_to"] as const;

const norm = (v: string | undefined) => (v ?? "").split(",").filter(Boolean).sort().join(",");

/** Cipler bir hazir gorunumle birebir ayniysa onun anahtari, degilse null. */
export function activePreset(q: RecordQuery, now = new Date()): PresetKey | null {
  for (const { value } of PRESETS) {
    const p = presetQuery(value, now);
    if (SHAPING.every((k) => norm(q[k]) === norm(p[k]))) return value;
  }
  return null;
}

/** Adres hic filtre tasimiyorsa varsayilan gorunum ("Hepsi"). */
export function isUnfiltered(q: RecordQuery): boolean {
  return Object.keys(q).length === 0;
}
