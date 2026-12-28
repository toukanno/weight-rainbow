import { describe, expect, it } from "vitest";
import { calcWeeklyReport } from "../src/logic.js";

const rec = (dt, wt, note = "") => ({ dt, wt, note });
const days = (start, weights) => weights.map((wt, i) => {
  const d = new Date(`${start}T00:00:00`);
  d.setDate(d.getDate() + i);
  const dt = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return wt === null ? null : rec(dt, wt);
}).filter(Boolean);

describe("calcWeeklyReport", () => {
  it("returns null for no records", () => {
    expect(calcWeeklyReport([])).toBeNull();
    expect(calcWeeklyReport(null)).toBeNull();
  });

  it("computes calendar 7-day average, previous week diff and deviations", () => {
    const records = [
      ...days("2026-12-13", [70, 70, 70, 70, 70, 70, 70]),
      ...days("2026-12-20", [69, 69.5, 70, 68.5, 69, 69.5, 68.5]),
    ];
    const r = calcWeeklyReport(records);
    expect(r.startDate).toBe("2026-12-20");
    expect(r.endDate).toBe("2026-12-26");
    expect(r.avg).toBe(69.1);
    expect(r.prevAvg).toBe(70);
    expect(r.diff).toBe(-0.9);
    expect(r.count).toBe(7);
    expect(r.remainingDays).toBe(0);
    expect(r.days[0].deviation).toBe(-0.1);
    expect(r.streak).toBe(14);
  });

  it("keeps missing days null and reports progress under 7 days", () => {
    const r = calcWeeklyReport(days("2026-12-24", [70, null, 69]));
    expect(r.count).toBe(2);
    expect(r.remainingDays).toBe(5);
    expect(r.days.filter((d) => d.wt === null)).toHaveLength(5);
    expect(r.days.at(-1).wt).toBe(69);
    expect(r.diff).toBeNull();
  });

  it("uses calendar window, not last 7 records, when records are sparse", () => {
    const records = [rec("2026-11-01", 80), rec("2026-12-26", 70)];
    const r = calcWeeklyReport(records);
    expect(r.avg).toBe(70);
    expect(r.prevAvg).toBeNull();
  });

  it("gives a summary from a single record without a comparison", () => {
    // The input-tab summary card relies on this: one record is enough to
    // show the 7-day average, with no previous-week diff yet.
    const r = calcWeeklyReport([rec("2026-12-26", 70)]);
    expect(r.avg).toBe(70);
    expect(r.diff).toBeNull();
    expect(r.count).toBe(1);
  });

  it("ignores invalid rows and does not mutate input order", () => {
    const records = [rec("2026-12-26", 70), { dt: "bad", wt: 1 }, rec("2026-12-25", 71)];
    const r = calcWeeklyReport(records);
    expect(r.avg).toBe(70.5);
    expect(records[0].dt).toBe("2026-12-26");
  });
});
