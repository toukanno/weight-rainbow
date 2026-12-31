import { isValidISODate } from "./logic.js";

export function shift(day, n) {
  if (!isValidISODate(day)) return "";
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export const monday = (day) => shift(day, -((new Date(day).getUTCDay() + 6) % 7));
export const avg = (values) =>
  values.length ? Math.round((values.reduce((s, v) => s + v, 0) * 100) / values.length) / 100 : null;
export const tagsOf = (text) => [...new Set((text || "").split(/\s+/).filter((t) => /^#\S+$/u.test(t)))];
export function groups(rows, key) {
  const result = new Map();
  for (const r of rows) {
    const id = key(r);
    if (!result.has(id)) result.set(id, []);
    result.get(id).push(r);
  }
  return result;
}
export function aggregate(rows, mode) {
  if (!mode) return rows;
  const by = groups(rows, (r) => (mode === "week" ? monday(r.dt) : r.dt.slice(0, 7)));
  return [...by.values()].map((list) => ({
    dt: list.at(-1).dt,
    start: list[0].dt,
    count: list.length,
    wt: avg(list.map((r) => r.wt)),
    bf: avg(list.map((r) => r.bf).filter(Number.isFinite)),
    bmi: avg(list.map((r) => r.bmi).filter(Number.isFinite)),
  }));
}
// The alternate always belongs to the opposite slot, whichever reading is primary.
export function readingGroup(row) {
  if (row.period !== "am" && row.period !== "pm") return "unassigned";
  if (row.alternate) return "paired";
  return row.period === "am" ? "amOnly" : "pmOnly";
}

export function refine(rows, f, history) {
  if (
    !f.scale &&
    !f.readings &&
    !f.hour &&
    !f.bmiMin &&
    !f.bmiMax &&
    !f.weekday &&
    !f.delta &&
    !f.tagQuery &&
    !f.noTags &&
    !f.pinned
  )
    return rows;
  const previous = new Map(history.map((r, i) => [r.dt, history[i - 1]]));
  return rows.filter((r) => {
    if (f.readings && readingGroup(r) !== f.readings) return false;
    if (f.scale && r.scale !== f.scale) return false;
    if (f.hour && r.measured?.slice(0, 2) !== f.hour) return false;
    if (f.weekday && String(new Date(r.dt).getUTCDay()) !== f.weekday) return false;
    if (
      (f.bmiMin || f.bmiMax) &&
      (r.bmi == null || (f.bmiMin && r.bmi < +f.bmiMin) || (f.bmiMax && r.bmi > +f.bmiMax))
    )
      return false;
    if (f.delta && (!previous.get(r.dt) || Math.abs(r.wt - previous.get(r.dt).wt) + 1e-8 < +f.delta)) return false;
    if (f.pinned && !r.pinned) return false;
    const tags = tagsOf([r.note, ...(r.tags || [])].join(" "));
    if (f.noTags && tags.length) return false;
    const terms = (f.tagQuery || "").trim().split(/\s+/).filter(Boolean);
    return (
      !terms.length || terms[f.anyTag ? "some" : "every"]((s) => tags.includes(s.startsWith("#") ? s : "#" + s))
    );
  });
}
export function bulkChange(rows, dates, action, value) {
  if (action === "remove") return rows.filter((r) => !dates.has(r.dt));
  return rows.map((r) => {
    if (!dates.has(r.dt)) return r;
    if (action === "clear") {
      const { versions, ...record } = r;
      return {
        ...record,
        note: "",
        ...(record.alternate ? { alternate: { ...record.alternate, note: "" } } : {}),
      };
    }
    if (tagsOf(r.note).includes(value)) return r;
    const note = [r.note, value].filter(Boolean).join(" ");
    if (note.length > 100) throw Error("length");
    return { ...r, note };
  });
}
export function revision(record, next) {
  const { versions = [], ...old } = record;
  const editedAt = new Date().toISOString();
  return { ...next, editedAt, versions: [{ at: editedAt, before: old }, ...versions].slice(0, 10) };
}
export function splitHistory(rows) {
  const monthly = groups(rows, (r) => r.dt.slice(0, 7));
  return [...monthly].map(([month, list]) => {
    const values = list.map((r) => r.wt);
    return {
      month,
      n: list.length,
      first: values[0],
      last: values.at(-1),
      avg: avg(values),
      min: Math.min(...values),
      max: Math.max(...values),
    };
  });
}

// Count recorded days, never count an excused absence as a measurement.
export function restAdjusted(rows, from, to, today) {
  const dates = new Set(rows.map((r) => r.dt));
  let day = dates.has(today) ? today : shift(today, -1),
    actual = 0,
    adjusted = 0,
    skipped = 0;
  const paused = from && to && from <= to;
  while (dates.has(day)) {
    actual++;
    day = shift(day, -1);
  }
  day = dates.has(today) ? today : shift(today, -1);
  while (day && rows.length && day >= rows[0].dt) {
    if (dates.has(day)) adjusted++;
    else if (paused && day >= from && day <= to) skipped++;
    else break;
    day = shift(day, -1);
  }
  return { actual, adjusted, skipped };
}
