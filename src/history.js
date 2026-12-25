import { filterRecordsByDateRange, recentRange, validateWeight, validateBodyFat, isValidISODate } from "./logic.js";

export function chartWindow(records, period, today) {
  if (period === "all") return records;
  const { from, to } = recentRange(today, Number(period));
  return filterRecordsByDateRange(records, from, to);
}

// The last valid row wins within one file. Replacing local records is opt-in.
export function planImport(current, rows, today, parseErrors = 0) {
  const local = new Map(current.map(r => [r.dt, r]));
  const incoming = new Map();
  let skipped = parseErrors;
  for (const row of rows) {
    const fat = validateBodyFat(row?.bf);
    if (!row || typeof row.dt !== "string" || !isValidISODate(row.dt) || row.dt > today ||
        !Number.isFinite(row.wt) || !validateWeight(row.wt).valid || !fat.valid ||
        (row.note != null && typeof row.note !== "string")) {
      skipped++;
      continue;
    }
    if (incoming.has(row.dt)) skipped++;
    incoming.set(row.dt, {
      dt: row.dt, wt: row.wt, bf: fat.bodyFat,
      bmi: Number.isFinite(row.bmi) && row.bmi > 0 ? row.bmi : null,
      note: (row.note || "").slice(0, 100),
      source: ["manual", "voice", "quick", "photo"].includes(row.source) ? row.source : "import",
      imageName: typeof row.imageName === "string" ? row.imageName.slice(0, 255) : "",
      createdAt: typeof row.createdAt === "string" && Number.isFinite(Date.parse(row.createdAt))
        ? row.createdAt : row.dt + "T12:00:00",
    });
  }
  const duplicates = [...incoming.keys()].filter(date => local.has(date)).length;
  return {
    added: incoming.size - duplicates, duplicates, skipped,
    merge(replace) {
      const result = new Map(local);
      for (const [date, row] of incoming) {
        if (replace || !result.has(date)) result.set(date, row);
      }
      return [...result.values()].sort((a, b) => a.dt.localeCompare(b.dt));
    },
  };
}

// Revert earlier keys if a later write fails, e.g. when the device is full.
export function storeChanges(storage, changes) {
  const previous = [];
  try {
    for (const [key, value] of Object.entries(changes)) {
      const before = storage.getItem(key);
      const after = JSON.stringify(value);
      if (before === after) continue;
      storage.setItem(key, after);
      previous.push([key, before]);
    }
    return true;
  } catch {
    for (const [key, value] of previous.reverse()) {
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
    }
    return false;
  }
}
