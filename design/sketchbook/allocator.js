/* Eskiz icin deterministik uygunluk onerisi. Uretim solver'i degildir. */
(function (root) {
  "use strict";
  function proposeStaffing(availability, capacity, maxSlots) {
    if (!Array.isArray(availability) || !availability.length) throw new Error("missing_availability");
    const count = availability[0].length;
    if (!Number.isInteger(capacity) || capacity < 1 || !Number.isInteger(maxSlots) || maxSlots < 1 ||
        availability.some(row => row.length !== count || row.some(v => ![0, 1, 2, 3].includes(v)))) {
      throw new Error("invalid_plan");
    }
    const loads = availability.map(() => 0);
    const assignments = availability.map(row => row.map(() => false));
    const eligible = slot => availability.map((row, user) => ({ user, state: row[slot] }))
      .filter(item => item.state === 1 || item.state === 2);
    const slots = Array.from({ length: count }, (_, slot) => slot)
      .sort((a, b) => eligible(a).length - eligible(b).length || a - b);
    for (const slot of slots) {
      const candidates = eligible(slot).filter(item => loads[item.user] < maxSlots)
        .sort((a, b) => loads[a.user] - loads[b.user] || b.state - a.state || a.user - b.user);
      for (const candidate of candidates.slice(0, capacity)) {
        assignments[candidate.user][slot] = true;
        loads[candidate.user]++;
      }
    }
    const coverage = Array.from({ length: count }, (_, slot) => assignments.filter(row => row[slot]).length);
    const shortfalls = coverage.map(value => Math.max(0, capacity - value));
    return { assignments, loads, coverage, shortfalls, complete: shortfalls.every(value => value === 0) };
  }
  root.proposeStaffing = proposeStaffing;
  if (typeof module !== "undefined") module.exports = { proposeStaffing };
})(typeof window !== "undefined" ? window : globalThis);
