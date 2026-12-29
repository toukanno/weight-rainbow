import { describe, expect, it } from "vitest";
import { buildSampleRecords, calcWeeklyReport } from "../src/logic.js";

describe("buildSampleRecords", () => {
  it("builds 60 deterministic fictional days ending today", () => {
    const a = buildSampleRecords("2026-12-27");
    const b = buildSampleRecords("2026-12-27");
    expect(a).toHaveLength(60);
    expect(a).toEqual(b);
    expect(a.at(-1).dt).toBe("2026-12-27");
    expect(a[0].dt).toBe("2026-10-29");
    expect(a.every((r) => r.source === "sample")).toBe(true);
  });
  it("feeds a complete weekly report with previous-week comparison", () => {
    const r = calcWeeklyReport(buildSampleRecords("2026-12-27"));
    expect(r.count).toBe(7);
    expect(r.diff).not.toBeNull();
    expect(r.streak).toBe(60);
  });
});
