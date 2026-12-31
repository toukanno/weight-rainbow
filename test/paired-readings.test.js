import { describe, expect, it } from "vitest";
import { buildSampleRecords } from "../src/logic.js";
import { inspectHistory } from "../src/history.js";
import { pairedReadingReport } from "../src/reports.js";
import { refine } from "../src/review.js";

const day = "2024-03-03";
const pair = (dt, am, pm, period = "am") => ({
  dt, period, wt: period === "am" ? am : pm,
  alternate: { wt: period === "am" ? pm : am },
});

describe("paired morning and evening readings", () => {
  it("compares the same days for both means, regardless of the chart reading", () => {
    const rows = [
      pair("2024-02-29", 64.25, 64.5, "pm"),
      pair(day, 64.05, 63.95),
      { dt: "2024-03-01", period: "pm", wt: 90 },
      { dt: "2024-03-02", period: "am", wt: 80 },
    ];
    const original = structuredClone(rows);
    const report = pairedReadingReport(rows, day);
    expect(report.pairs).toEqual([
      { dt: day, am: 64.05, pm: 63.95, delta: -0.1 },
      { dt: "2024-02-29", am: 64.25, pm: 64.5, delta: 0.25 },
    ]);
    expect(report.means).toEqual({ am: 64.15, pm: 64.23, delta: 0.08 });
    expect(report.amOnly).toBe(1);
    expect(report.pmOnly).toBe(1);
    expect(rows).toEqual(original);
  });

  it("uses same-day differences before rounding means and rounds both signs symmetrically", () => {
    for (const sign of [1, -1]) {
      const rows = [pair(day, 60, 60), pair("2024-03-01", 60, 60 + sign * 0.01)];
      expect(pairedReadingReport(rows, day).means.delta).toBe(sign * 0.01);
    }
    const sample = [pair(day, 60, 59.99), pair("2024-03-02", 60, 60), pair("2024-03-01", 60, 60)];
    expect(pairedReadingReport(sample, day).means.delta).toBe(0);
  });

  it("does not guess a slot from the clock or combine measurements across dates", () => {
    const rows = [
      { dt: "2024-03-01", wt: 65, measured: "07:15" },
      { dt: "2024-03-02", wt: 64, period: "pm" },
      { dt: day, wt: 63, period: "am", alternate: null },
    ];
    expect(pairedReadingReport(rows, day)).toMatchObject({
      pairs: [], means: null, unassigned: 1, amOnly: 1, pmOnly: 1,
    });
    expect(pairedReadingReport([], day).means).toBeNull();
  });

  it.each([
    ["7", "2024-02-26", "2024-02-25"],
    ["30", "2024-02-03", "2024-02-02"],
    ["90", "2023-12-05", "2023-12-04"],
  ])("anchors the %s-day inclusive window on today, not the latest entry", (period, start, before) => {
    const rows = [pair(before, 60, 65), pair(start, 60, 60), pair("2024-03-04", 60, 61)];
    const report = pairedReadingReport(rows, day, period);
    expect(report.from).toBe(start);
    expect(report.to).toBe(day);
    expect(report.pairs.map((p) => p.dt)).toEqual([start]);
    expect(report.means.delta).toBe(0);
    expect(pairedReadingReport(rows, day, "all").pairs.map((p) => p.dt)).toEqual([start, before]);
  });

  it("keeps local days stable across daylight saving time", () => {
    const result = pairedReadingReport([pair("2024-03-05", 60, 60.05)], "2024-03-11", "7");
    expect(result.from).toBe("2024-03-05");
    expect(result.pairs).toHaveLength(1);
  });

  it("excludes ambiguous, invalid and future data without changing source records", () => {
    const rows = [pair(day, 60, 90), pair(day, 60, 61), pair("2024-03-01", 60, NaN),
      pair("2024-03-02", 0, 61), pair("2024-02-30", 65, 66), pair("2024-03-04", 60, 62), null];
    expect(pairedReadingReport(rows, day, "all")).toMatchObject({ pairs: [], means: null, excluded: 3 });
  });

  it("reads the validated backup format and normalizes legacy floating-point residue", () => {
    const { records, invalid } = inspectHistory([pair(day, 78.80000000000001, 78.8, "pm")]);
    expect(invalid).toBe(0);
    expect(pairedReadingReport(records, day).means).toEqual({ am: 78.8, pm: 78.8, delta: 0 });
  });

  it("lets a first-time user try the comparison with fictional data only", () => {
    const rows = buildSampleRecords(day);
    const { records, invalid } = inspectHistory(rows);
    expect(invalid).toBe(0);
    const report = pairedReadingReport(records, day, "30");
    expect(report.pairs).toHaveLength(18);
    expect(report.unassigned).toBe(6);
    expect(report.amOnly + report.pmOnly).toBe(6);
    expect(rows.filter((row) => row.alternate).every((row) => row.alternate.source === "sample")).toBe(true);
  });

  it("filters the same four groups in history and combines them with other criteria", () => {
    const rows = [
      { dt: "2024-02-27", wt: 62, period: "am" },
      { dt: "2024-02-28", wt: 63, period: "pm", alternate: null },
      { dt: "2024-02-29", wt: 62, measured: "06:30" },
      pair("2024-03-01", 65, 65.4, "pm"),
      { ...pair(day, 64.4, 64.6), pinned: true },
    ];
    const filter = (readings, more) => refine(rows, { readings, ...more }, rows);
    expect(filter("amOnly")).toEqual([rows[0]]);
    expect(filter("pmOnly")).toEqual([rows[1]]);
    expect(filter("unassigned")).toEqual([rows[2]]);
    expect(filter("paired")).toEqual(rows.slice(3));
    expect(filter("paired", { pinned: true })).toEqual([rows[4]]);
    expect(filter("")).toBe(rows);
  });
});
