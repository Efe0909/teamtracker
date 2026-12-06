import { describe, expect, it } from "vitest";
import type { EventSummary } from "../../api/types";
import { activeEventPreset, eventPresetQuery, matchesEventQuery } from "./eventPresets";

const WED = new Date(2026, 10, 11);
const ev = (p: Partial<EventSummary>) => ({ kind_id: "k", status: "planning", priority: "normal", owner_id: "u1", date: "2026-11-12", ...p }) as EventSummary;

describe("etkinlik hazır görünümleri", () => {
  it("her görünüm kendi çiplerini doldurur ve geri tanınır", () => {
    expect(eventPresetQuery("upcoming", WED)).toEqual({ date_from: "2026-11-11" });
    expect(eventPresetQuery("past", WED)).toEqual({ date_to: "2026-11-10" });
    expect(eventPresetQuery("week", WED)).toEqual({ date_from: "2026-11-09", date_to: "2026-11-15" });
    for (const k of ["upcoming", "week", "mine", "past", "pool"] as const) expect(activeEventPreset(eventPresetQuery(k, WED), WED)).toBe(k);
    expect(activeEventPreset({ date_from: "2026-11-11", kind: "x" }, WED)).toBeNull();
  });

  it("süzme: tarih aralığı, havuz, çok değerli kişi", () => {
    expect(matchesEventQuery(ev({}), eventPresetQuery("upcoming", WED), "u1")).toBe(true);
    expect(matchesEventQuery(ev({}), eventPresetQuery("past", WED), "u1")).toBe(false);
    expect(matchesEventQuery(ev({ date: null }), eventPresetQuery("pool", WED), "u1")).toBe(true);
    expect(matchesEventQuery(ev({ date: null }), eventPresetQuery("upcoming", WED), "u1")).toBe(false);
    expect(matchesEventQuery(ev({}), { person: "me,u2" }, "u1")).toBe(true);
    expect(matchesEventQuery(ev({ owner_id: "u3" }), { person: "me,u2" }, "u1")).toBe(false);
  });
});
