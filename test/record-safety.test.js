import { describe, it, expect, vi } from "vitest";
import { chartWindow, planImport, storeChanges } from "../src/history.js";
import { calcPeriodSummary } from "../src/logic.js";
import { configureReminder } from "../src/reminder.js";

const today = "2026-01-04";
const row = (dt, wt = 62) => ({ dt, wt });
const recent = row(today);
const days = count => Array.from({ length: count }, (_, i) =>
  row(new Date(Date.parse(today) - i * 86400000).toISOString().slice(0, 10), 60 + i / 10)
).reverse();

describe("chart and summary", () => {
  it.each([7, 30, 90])("includes exactly %i calendar days", n => {
    const records = [...days(100), row("2026-01-05")];
    expect(chartWindow(records, String(n), today)).toEqual(days(n));
    expect(calcPeriodSummary(records, n, today).count).toBe(n);
  });
  it("shows no stats outside the range", () => {
    expect(calcPeriodSummary([row("2025-12-28")], 7, today)).toBeNull();
  });
});

describe("import", () => {
  it("does not trim history when adding the 181st day", () => {
    const records = days(181);
    expect(planImport(records.slice(0,180), [recent], today).merge(false)).toHaveLength(181);
  });
  it("keeps local data unless replacement is selected", () => {
    const plan = planImport([recent], [row(today, 63), row(today, 65)], today);
    expect(plan).toMatchObject({skipped:1, duplicates:1, added:0});
    expect(plan.merge(false)[0]).toEqual(recent);
    expect(plan.merge(true)[0].wt).toBe(65);
  });
  it("excludes impossible dates, future dates, invalid types and ranges", () => {
    const plan = planImport([], [null, row("2025-02-29"), row("2026-01-05"),
      row(today, 800), {...recent, bf:80}, {...recent,note:42}, recent], today, 2);
    expect(plan).toMatchObject({skipped:8, added:1});
  });
  it("normalizes imported source and BMI", () => {
    expect(planImport([], [{...recent, source:"unknown", bmi:"22"}], today).merge(false)[0])
      .toMatchObject({source:"import", bmi:null});
  });
});

it("restores earlier writes on a quota failure", () => {
  const data = new Map([["records", "[]"]]);
  const storage = {
    getItem: k => data.get(k) ?? null,
    setItem(k, v) { if (k === "profile") throw Error("full"); data.set(k,v); },
    removeItem: k => data.delete(k),
  };
  expect(storeChanges(storage, {records:[recent], settings:{}, profile:{}})).toBe(false);
  expect([...data]).toEqual([["records","[]"]]);
});

describe("iOS reminder", () => {
  const api = () => ({
    checkPermissions: vi.fn(async () => ({display:"prompt"})),
    requestPermissions: vi.fn(async () => ({display:"granted"})),
    schedule: vi.fn(), cancel: vi.fn(),
  });
  it("reuses one notification ID for changes and cancellation", async () => {
    const plugin = api();
    for (const time of ["21:00", "07:05"]) await configureReminder(plugin, true, time, "App", "Reminder");
    const [a,b] = plugin.schedule.mock.calls.map(([call]) => call.notifications[0]);
    expect(b.id).toBe(a.id);
    expect(b.schedule).toEqual({on:{hour:7,minute:5},repeats:true});
    await configureReminder(plugin, false);
    expect(plugin.cancel).toHaveBeenLastCalledWith({notifications:expect.arrayContaining([{id:a.id}])});
  });
  it("does not schedule after denial", async () => {
    const plugin = api();
    plugin.checkPermissions.mockResolvedValue({display:"denied"});
    await expect(configureReminder(plugin, true, "09:30")).rejects.toThrow("denied");
    expect(plugin.schedule).not.toHaveBeenCalled();
    expect(plugin.requestPermissions).not.toHaveBeenCalled();
  });
});
