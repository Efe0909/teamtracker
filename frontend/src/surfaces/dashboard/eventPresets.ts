// Etkinlik hazir gorunumleri: gorevlerdeki gibi (taskPresets.ts) yalniz GORUNUR filtre
// cipleri doldurur, gizli sorgu yok. Cok degerli alanlar virgulle (VEYA). Suzme istemcide.

import type { EventSummary } from "../../api/types";
import { toIsoDay } from "../../lib/labels";
import type { EventQuery } from "./routes";
import { weekRange } from "./taskPresets";

export const EVENT_PRESETS = [
  { value: "upcoming", label: "Yaklaşan" },
  { value: "week", label: "Bu hafta" },
  { value: "mine", label: "Etkinliklerim" },
  { value: "past", label: "Geçmiş" },
  { value: "pool", label: "Havuz" },
] as const;
export type EventPresetKey = (typeof EVENT_PRESETS)[number]["value"] | "all";
/** Basit kipte gorunen hazir gorunumler (spec/18). */
export const SIMPLE_EVENT_PRESETS: readonly EventPresetKey[] = ["upcoming", "mine", "past"];

const day = (d: Date, plus: number) => toIsoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus));

export function eventPresetQuery(key: EventPresetKey, now = new Date()): EventQuery {
  switch (key) {
    // Iptal haric hepsi (tum cipler bosalinca buraya donulur).
    case "all": return { status: "idea,planning,confirmed,done" };
    case "upcoming": return { date_from: day(now, 0) };
    case "week": { const w = weekRange(now); return { date_from: w.due_from, date_to: w.due_to }; }
    case "mine": return { person: "me", date_from: day(now, 0) };
    case "past": return { date_to: day(now, -1) };
    // Tarihi henuz olmayanlar.
    case "pool": return { undated: "1" };
  }
}

const SHAPING = ["kind", "status", "priority", "person", "date_from", "date_to", "undated"] as const;
const norm = (v: string | undefined) => (v ?? "").split(",").filter(Boolean).sort().join(",");

/** Cipler bir hazir gorunumle birebir ayniysa onun anahtari, degilse null. */
export function activeEventPreset(q: EventQuery, now = new Date()): EventPresetKey | null {
  for (const value of [...EVENT_PRESETS.map((p) => p.value), "all" as const]) {
    const p = eventPresetQuery(value, now);
    if (SHAPING.every((k) => norm(q[k]) === norm(p[k]))) return value;
  }
  return null;
}

export function isEventUnfiltered(q: EventQuery): boolean {
  return Object.keys(q).length === 0;
}

const list = (v: string | undefined) => (v ?? "").split(",").filter(Boolean);

/** Arama disindaki cipler. `meId`: "me" degerinin karsiligi. */
export function matchesEventQuery(e: EventSummary, q: EventQuery, meId: string): boolean {
  const any = (v: string | undefined, x: string | null) => list(v).length === 0 || (x !== null && list(v).includes(x));
  if (!any(q.kind, e.kind_id) || !any(q.status, e.status) || !any(q.priority, e.priority)) return false;
  const people = list(q.person).map((p) => (p === "me" ? meId : p));
  if (people.length > 0 && !(e.owner_id !== null && people.includes(e.owner_id))) return false;
  if (q.undated === "1") return e.date === null;
  if (q.date_from !== undefined && (e.date === null || e.date < q.date_from)) return false;
  if (q.date_to !== undefined && (e.date === null || e.date > q.date_to)) return false;
  return true;
}
