import { describe, expect, it } from "vitest";
import { activePreset, isUnfiltered, presetQuery, weekRange } from "./taskPresets";

// 2026-11-11 Çarşamba
const WED = new Date(2026, 10, 11);

describe("görev hazır görünümleri", () => {
  it("hafta pazartesi–pazar; pazar günü de aynı hafta", () => {
    expect(weekRange(WED)).toEqual({ due_from: "2026-11-09", due_to: "2026-11-15" });
    expect(weekRange(new Date(2026, 10, 15))).toEqual({ due_from: "2026-11-09", due_to: "2026-11-15" });
    expect(weekRange(new Date(2026, 10, 9))).toEqual({ due_from: "2026-11-09", due_to: "2026-11-15" });
  });

  it("her görünüm kendi çiplerini doldurur", () => {
    expect(presetQuery("all", WED)).toEqual({ status: "open,in_progress,pending" });
    expect(presetQuery("mine", WED)).toEqual({ person: "me", status: "open,in_progress,pending" });
    expect(presetQuery("overdue", WED)).toEqual({ status: "open,in_progress,pending", due_to: "2026-11-10" });
    expect(presetQuery("unassigned", WED).person).toBe("none");
    expect(presetQuery("week", WED).status).toBeUndefined();
  });

  it("görünüm yalnız çipler birebir eşleşince etkin; sıra ve arama fark etmez", () => {
    expect(activePreset({ status: "pending,open,in_progress", search: "x" }, WED)).toBe("all");
    expect(activePreset({ status: "open,in_progress,pending", person: "me" }, WED)).toBe("mine");
    expect(activePreset({ status: "open", person: "me" }, WED)).toBeNull();
    expect(activePreset({ status: "open,in_progress,pending", priority: "high" }, WED)).toBeNull();
    expect(activePreset({}, WED)).toBeNull();
  });

  it("adres boşsa varsayılan görünüm uygulanır", () => {
    expect(isUnfiltered({})).toBe(true);
    expect(isUnfiltered({ sort: "activity" })).toBe(false);
  });
});
