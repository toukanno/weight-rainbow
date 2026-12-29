import { it, expect } from "vitest";
import {
  shift,
  daysBetween,
  monday,
  aggregate,
  refine,
  bulkChange,
  revision,
  splitHistory,
  tagsOf,
} from "../src/review.js";
import { parseCSVImport } from "../src/logic.js";

const rows = [
  { dt: "2024-02-29", wt: 64.05, bf: 19, bmi: 23, note: "#a #b" },
  { dt: "2024-03-03", wt: 65.05, note: "#b" },
  { dt: "2024-03-04", wt: 66.05, bf: 21, bmi: 24, pinned: true },
];
it("keeps calendar windows stable across leap days and clock changes", () => {
  expect(shift("2024-03-01", -1)).toBe("2024-02-29");
  expect(shift("2025-12-31", 1)).toBe("2026-01-01");
  expect(monday("2026-03-08")).toBe("2026-03-02");
  expect(daysBetween("2026-03-08", "2026-03-09")).toBe(1);
});
it("groups by Monday and skips missing composition readings", () => {
  expect(aggregate(rows, "week")[0]).toMatchObject({ wt: 64.55, bf: 19, bmi: 23, count: 2, dt: "2024-03-03" });
  expect(aggregate(rows, "month")[1]).toMatchObject({ count: 2, bf: 21 });
  expect(splitHistory(rows)[1]).toMatchObject({ n: 2, min: 65.05, max: 66.05, avg: 65.55 });
  expect(aggregate(rows, "")).toBe(rows);
});
it("uses original previous readings after filtering and excludes missing BMI", () => {
  expect(refine([rows[2]], { weekday: "1", delta: "1", pinned: true }, rows)).toEqual([rows[2]]);
  expect(refine(rows, { bmiMax: "23" }, rows)).toEqual([rows[0]]);
  expect(refine(rows, { tagQuery: "a #b" }, rows)).toEqual([rows[0]]);
  expect(refine(rows, { tagQuery: "a b", anyTag: true }, rows)).toEqual(rows.slice(0, 2));
  expect(refine(rows, { noTags: true }, rows)).toEqual([rows[2]]);
  expect(tagsOf("#a #a\n#b")).toEqual(["#a", "#b"]);
});
it("keeps edits immutable and avoids recursively retaining nested revisions", () => {
  let r = rows[0];
  for (let i = 0; i < 12; i++) r = revision(r, { wt: 68 + i, dt: r.dt });
  expect(r.versions.length).toBe(10);
  expect(r.versions[0].before.wt).toBe(78);
  expect(r.versions[0].before.versions).toBeUndefined();
  const list = [r, ...rows.slice(1)],
    dates = new Set([r.dt]);
  expect(bulkChange(list, dates, "clear")[0].versions).toBeUndefined();
  expect(bulkChange(list, dates, "remove")).toEqual(rows.slice(1));
  expect(bulkChange(rows, dates, "tag", "#a")[0]).toEqual(rows[0]);
  expect(() => bulkChange(rows, dates, "tag", "x".repeat(100))).toThrow();
});
it.each([",", ";", "\t"])("reads delimiter %s and handles quoted notes", (separator) => {
  const csv =
    ["date", "weight", "bf", "note"].join(separator) +
    "\r\n" +
    ["2026年03月04日", "60", "未測定", '"abc' + separator + 'def"'].join(separator);
  expect(parseCSVImport(csv, { blanks: true }).records[0]).toMatchObject({
    dt: "2026-03-04",
    wt: 60,
    bf: null,
    note: "abc" + separator + "def",
  });
});
it("requires a date order and converts pounds once", () => {
  const csv = "date,weight(lb)\n03/04/2026,150";
  expect(parseCSVImport(csv).records).toHaveLength(0);
  expect(parseCSVImport(csv, { order: "dmy" }).records[0]).toMatchObject({ dt: "2026-04-03", wt: 68.04 });
  expect(parseCSVImport(csv, { order: "mdy", unit: "lb" }).records[0]).toMatchObject({
    dt: "2026-03-04",
    wt: 68.04,
  });
});
import { upcoming, configureReminder } from "../src/reminder.js";
it("applies selected days, pause, recorded days and weekend time in local time", () => {
  const options = {
    now: new Date(2026, 11, 25, 9),
    weekendTime: "08:15",
    pauseThrough: "2026-12-25",
    reminderDays: [1, 5, 6],
  };
  const times = upcoming("20:00", options, 4);
  expect(times.map((x) => [x.index, x.at.getHours(), x.at.getMinutes()])).toEqual([
    [1, 8, 15],
    [3, 20, 0],
  ]);
  expect(upcoming("20:00", { ...options, pauseThrough: "", recorded: true, skipRecorded: true }, 1)).toEqual([]);
});
it("clears stale slots for a pause longer than the scheduling window", async () => {
  const cancelled = [];
  const api = {
    checkPermissions: async () => ({ display: "granted" }),
    cancel: async ({ notifications }) => cancelled.push(...notifications),
  };
  expect(
    await configureReminder(api, true, "15:00", "Notice", "Body", {
      now: new Date(2026, 11, 25),
      pauseThrough: "2027-04-01",
    })
  ).toEqual([]);
  expect(cancelled).toHaveLength(49);
});

import { protectBackup, unlockBackup } from "../src/backup.js";
import {
  periodComparison,
  stableRanges,
  bandStats,
  circularSpread,
  crossings,
  forecastChecks,
  reportTables,
} from "../src/reports.js";
import { trimRecords } from "../src/logic.js";
it("requires the matching passphrase and preserves all JSON fields", async () => {
  const payload = { records: rows, profile: { name: "個人情報" } };
  const file = await protectBackup(payload, "sample passphrase");
  expect(JSON.stringify(file)).not.toContain("個人情報");
  await expect(unlockBackup(file, "wrong passphrase")).rejects.toThrow();
  expect(await unlockBackup(file, "sample passphrase")).toEqual(payload);
});
it("keeps all 7300 records unless a caller explicitly asks to trim", () => {
  const data = Array.from({ length: 7300 }, (_, i) => ({ dt: shift("2000-01-01", i), wt: 65 }));
  expect(trimRecords(data)).toHaveLength(7300);
  expect(trimRecords(data, 20)).toHaveLength(20);
});
it("counts missing dates as breaks and uses inclusive weight limits", () => {
  expect(stableRanges(rows, 2, 1)).toEqual([["2024-03-03", "2024-03-04", 1]]);
  expect(bandStats(rows, 64.05, 66.05)).toEqual({ data: [0, 3, 0], run: 2 });
  expect(periodComparison(rows, "2024-02-29", "2024-03-03", 2).map((x) => x.count)).toEqual([1, 2]);
});
it("uses the shorter arc across midnight", () => {
  expect(circularSpread([{ measured: "00:05" }, { measured: "23:55" }])).toBe(10);
});
it("excludes future information from historical estimates", () => {
  const series = Array.from({ length: 18 }, (_, i) => ({ dt: shift("2024-03-01", i), wt: i < 14 ? 60 : 65 }));
  expect(forecastChecks(series).find((row) => row[1] === "2024-03-15")).toEqual([
    "2024-03-14",
    "2024-03-15",
    60,
    65,
    5,
  ]);
  expect(crossings(series)).toEqual([]);
  const tables = reportTables(series, "details", "2024-03-18", (_, en) => en, String, { noForecast: true });
  expect(tables.some((t) => t.title.includes("forecasts"))).toBe(false);
});

it("removes only today's backup notification after recording", () => {
  const now = new Date(2026, 11, 25, 6);
  const options = { now, retryTime: "19:00" };
  const slots = upcoming("07:00", options);
  expect(slots).toHaveLength(48);
  expect(slots.slice(0, 3).map((s) => s.at.getHours())).toEqual([7, 19, 7]);
  const after = upcoming("07:00", { ...options, recorded: true });
  expect(after.slice(0, 2).map((s) => s.at.getDate())).toEqual([25, 26]);
});
it("defers only today, retaining tomorrow at a fixed offset", () => {
  const now = new Date("2026-12-25T04:00Z"),
    snoozeAt = "2026-12-25T04:30:00.000Z";
  const slots = upcoming("16:00", { now, fixedOffset: -540, snoozeAt, snoozeDay: "2026-12-25" });
  expect(slots.slice(0, 2).map((s) => s.at.toISOString())).toEqual([snoozeAt, "2026-12-26T07:00:00.000Z"]);
});
it("maps alternate columns without retaining ignored fields", () => {
  const data = parseCSVImport("who,day,reading\nname,2026-11-20,78.5", { mapping: ["-", "date", "weight"] });
  expect(data.records[0]).toMatchObject({ dt: "2026-11-20", wt: 78.5 });
  expect(JSON.stringify(data)).not.toContain("name");
});

import { restAdjusted } from "../src/review.js";
it("shows separately how planned rest connects days and never adds readings", () => {
  expect(restAdjusted(rows, "2024-03-01", "2024-03-02", "2024-03-04")).toEqual({
    actual: 2,
    adjusted: 3,
    skipped: 2,
  });
  expect(restAdjusted(rows, "2024-03-01", "2024-03-01", "2024-03-04").adjusted).toBe(2);
});
