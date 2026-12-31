import { expect, it } from "vitest";
import { csvEscape, parseCSVImport, readingRows } from "../src/logic.js";
import { planImport } from "../src/history.js";

const today = "2026-01-31";
const reading = (wt, note = "", extra = {}) => ({ wt, bmi: null, bf: null, note, source: "manual", imageName: "", createdAt: null, ...extra });
const plain = { dt: "2026-01-01", ...reading(64, "one reading") };
const amMain = { dt: "2026-01-02", ...reading(65.1, "morning, main", { bf: 20.5 }), period: "am", alternate: reading(66.2, "evening", { source: "voice" }) };
const pmMain = { dt: "2026-01-03", ...reading(66.4, "evening\nmain"), period: "pm", alternate: reading(65.3, "morning", { bf: 21 }) };
const pmOnly = { dt: "2026-01-04", ...reading(66), period: "pm" };
const records = [plain, amMain, pmMain, pmOnly];

const HEADERS = {
  ja: ["日付", "体重 (kg)", "BMI", "体脂肪率 (%)", "入力方法", "メモ", "時間帯", "代表値"],
  en: ["Date", "Weight (kg)", "BMI", "Body Fat (%)", "Source", "Note", "Time of day", "Daily value"],
};
const VALUES = { ja: { am: "朝", pm: "夜", yes: "○" }, en: { am: "Morning", pm: "Evening", yes: "Yes" } };
const cells = (r, lang) => [r.dt, r.wt, r.bmi, r.bf, r.source, r.note, VALUES[lang][r.period], r.daily ? VALUES[lang].yes : ""];
const file = (rows, lang = "ja") => "\uFEFF" + [HEADERS[lang], ...rows.map((r) => cells(r, lang))].map((row) => row.map(csvEscape).join(",")).join("\r\n");
const restore = (text, current = [], ...options) => {
  const { records: rows, errors } = parseCSVImport(text);
  expect(errors).toEqual([]);
  return planImport(current, rows, today).merge(true, ...options);
};

it("writes one row per reading, morning first, and marks the daily value", () => {
  expect(readingRows(records).map((r) => [r.dt, r.period, r.wt, r.daily])).toEqual([
    ["2026-01-01", undefined, 64, true],
    ["2026-01-02", "am", 65.1, true],
    ["2026-01-02", "pm", 66.2, false],
    ["2026-01-03", "am", 65.3, false],
    ["2026-01-03", "pm", 66.4, true],
    ["2026-01-04", "pm", 66, true],
  ]);
  expect(readingRows(records).some((r) => "alternate" in r)).toBe(false);
});

it.each(["ja", "en"])("restores both readings from a %s file in any row order", (lang) => {
  const rows = readingRows(records);
  expect(restore(file(rows, lang))).toEqual(records);
  expect(restore(file([...rows].reverse(), lang))).toEqual(records);
  expect(restore(file([...rows].sort((a, b) => a.wt - b.wt), lang))).toEqual(records);
});

it("reads files written before the period columns existed", () => {
  const text = "日付,体重 (kg),BMI,体脂肪率 (%),入力方法,メモ\r\n2026-01-01,64,,,manual,one reading\r\n2026-01-02,65,,20,voice,";
  const [first, second] = restore(text);
  expect(first).toEqual(plain);
  expect(second).toMatchObject({ dt: "2026-01-02", wt: 65, bf: 20, source: "voice" });
  expect(second.period).toBeUndefined();
  // An old file still leaves the other reading on the device alone.
  expect(restore(text, [amMain], new Map(), true)[1]).toMatchObject({ wt: 65, period: "am", alternate: amMain.alternate });
});

it("uses the later row as the daily value when no row or both rows are marked", () => {
  const rows = readingRows([amMain]);
  for (const daily of [true, false]) {
    const [day] = restore(file(rows.map((r) => ({ ...r, daily }))));
    expect(day).toMatchObject({ period: "pm", wt: 66.2, alternate: { wt: 65.1 } });
  }
});

it("keeps repeated or unlabelled rows as choices instead of joining them", () => {
  const rows = readingRows([amMain]);
  const twice = planImport([], parseCSVImport(file([...rows, ...rows])).records, today);
  expect(twice.repeated).toBe(1);
  expect(twice.merge(false)).toEqual([amMain]);
  const same = planImport([], parseCSVImport("date,weight,period\n2026-01-02,65,am\n2026-01-02,66,am").records, today);
  expect(same.repeated).toBe(1);
  const unknown = planImport([], parseCSVImport("date,weight,period\n2026-01-02,65,am\n2026-01-02,66,noon").records, today);
  expect(unknown.repeated).toBe(1);
  expect(unknown.merge(false)[0].alternate).toBeUndefined();
});

it("keeps the valid reading when the other row has an error", () => {
  const { records: rows, errors } = parseCSVImport("date,weight,period,daily\n2026-01-02,65,am,1\n2026-01-02,999999,pm,");
  expect(errors).toHaveLength(1);
  expect(rows).toEqual([{ dt: "2026-01-02", wt: 65, bmi: null, period: "am" }]);
});

it("keeps the reading that a file does not contain", () => {
  const onlyEvening = "date,weight,period\n2026-01-02,67,pm";
  const [day] = restore(onlyEvening, [amMain], new Map(), true);
  expect(day).toMatchObject({ period: "pm", wt: 67, note: "evening", source: "voice" });
  expect(day.alternate).toMatchObject({ wt: 65.1, bf: 20.5, note: "morning, main" });
  // Without "keep existing values" the file replaces the whole day.
  expect(restore(onlyEvening, [amMain])[0].alternate).toBeUndefined();
});

it("fills omitted fields from the same period even if the daily value changed", () => {
  const stored = { ...amMain, imageName: "am.jpg", pinned: true, alternate: { ...amMain.alternate, imageName: "pm.jpg" } };
  const swapped = "date,weight,period,daily\n2026-01-02,65,am,\n2026-01-02,66,pm,1";
  const [day] = restore(swapped, [stored], new Map(), true);
  expect(day).toMatchObject({ wt: 66, period: "pm", note: "evening", imageName: "pm.jpg", pinned: true });
  expect(day.alternate).toMatchObject({ wt: 65, bf: 20.5, note: "morning, main", imageName: "am.jpg" });
});

it("treats a stored day without a period as morning when the file has both", () => {
  const stored = { ...plain, bf: 20, imageName: "am.jpg", createdAt: "2026-01-01T08:00:00.000Z" };
  const [day] = restore("date,weight,period,daily\n2026-01-01,65,am,\n2026-01-01,66,pm,1", [stored], new Map(), true);
  expect(day).toMatchObject({ wt: 66, period: "pm", bf: null, note: "", imageName: "" });
  expect(day.alternate).toMatchObject({ wt: 65, bf: 20, note: "one reading", imageName: "am.jpg", createdAt: stored.createdAt });
  const [evening] = restore("date,weight,period\n2026-01-01,66,pm", [stored], new Map(), true);
  expect(evening).toMatchObject({ wt: 66, period: "pm", note: "one reading" });
  expect(evening.alternate).toBeUndefined();
});

it("checks BMI and note length on both readings", () => {
  const long = { ...amMain, alternate: reading(66.2, "x".repeat(101), { bmi: 40 }) };
  const plan = planImport([], parseCSVImport(file(readingRows([long]))).records, today, 0, 170);
  expect(plan.bmiWarnings).toEqual(["2026-01-02"]);
  expect(plan.longNotes.has("2026-01-02")).toBe(true);
  expect(plan.merge(false)[0].alternate).toMatchObject({ bmi: null, note: "x".repeat(100) });
});
