import { expect, it } from "vitest";
import { recentRange, filterRecords, filterRecordsByDateRange } from "../src/logic.js";

it("counts today and crosses a year boundary", () => {
  expect(recentRange("2026-01-03", 7)).toEqual({from:"2025-12-28", to:"2026-01-03"});
});
it("includes leap day in a 30-day window", () => {
  expect(recentRange("2024-03-01", 30).from).toBe("2024-02-01");
});
it("combines note search with inclusive date boundaries", () => {
  const records = [1,2,3,4].map(day => ({dt:"2026-01-0"+day, wt:65, note:day===3?"night":"morning"}));
  const {from,to} = recentRange("2026-01-08",7);
  expect(filterRecordsByDateRange(filterRecords(records,"morning"),from,to)).toEqual([records[1], records[3]]);
});
