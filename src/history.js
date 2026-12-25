import { calculateBMI, filterRecordsByDateRange, recentRange, validateWeight, validateBodyFat, isValidISODate } from "./logic.js";

export function chartWindow(records, period, today) {
  if (period === "all") return records;
  const { from, to } = recentRange(today, Number(period));
  return filterRecordsByDateRange(records, from, to);
}

// Legacy arithmetic can serialize 78.8 as 78.80000000000001.
// Validate the decimal precision without rewriting the original measurement.
function validStoredWeight(value) {
  if (!Number.isFinite(value)) return false;
  const rounded = Math.round(value * 100) / 100;
  return Math.abs(value - rounded) <= Number.EPSILON * Math.abs(value) * 2 && validateWeight(rounded).valid;
}

// The last valid row wins within one file. Replacing local records is opt-in.
export function planImport(current, rows, today, parseErrors = 0, heightCm = null) {
  const local = new Map(current.map(r => [r.dt, r]));
  const incoming = new Map();
  const bmiWarnings = [];
  let skipped = parseErrors;
  for (const row of rows) {
    const fat = validateBodyFat(row?.bf);
    if (!row || typeof row.dt !== "string" || !isValidISODate(row.dt) || row.dt > today ||
        !validStoredWeight(row.wt) || (row.bf != null && !["string","number"].includes(typeof row.bf)) || !fat.valid ||
        (row.note != null && typeof row.note !== "string")) {
      skipped++;
      continue;
    }
    if (incoming.has(row.dt)) skipped++;
    const expected = calculateBMI(row.wt, heightCm);
    const bmi = validBMI(row.wt, row.bmi);
    const mismatch = row.bmi != null && (!bmi || (expected && Math.abs(expected - bmi) > 0.11));
    if (mismatch) bmiWarnings.push(row.dt);
    incoming.set(row.dt, {
      dt: row.dt, wt: row.wt, bf: fat.bodyFat,
      bmi: mismatch ? null : bmi,
      note: (row.note || "").slice(0, 100),
      source: ["manual", "voice", "quick", "photo"].includes(row.source) ? row.source : "import",
      imageName: typeof row.imageName === "string" ? row.imageName.slice(0, 255) : "",
      createdAt: typeof row.createdAt === "string" && Number.isFinite(Date.parse(row.createdAt))
        ? row.createdAt : row.dt + "T12:00:00",
    });
  }
  const duplicates = [...incoming.keys()].filter(date => local.has(date)).length;
  return {
    bmiWarnings,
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

function validBMI(weight, bmi) {
  return Number.isFinite(bmi) && bmi >= calculateBMI(weight, 250) && bmi <= calculateBMI(weight, 80)
    ? bmi : null;
}

// Keep the original storage untouched until ambiguous rows can be reviewed.
export function inspectHistory(rows) {
  const records = [], seen = new Set();
  let invalid = 0, duplicates = 0;
  for (const row of rows) {
    if (typeof row?.dt !== "string" || !isValidISODate(row.dt) || !validStoredWeight(row.wt)
        || !validateBodyFat(row.bf).valid
        || (row.note != null && typeof row.note !== "string")) {
      invalid++;
      continue;
    }
    if (seen.has(row.dt)) duplicates++;
    seen.add(row.dt);
    const clean = {...row};
    if (row.bmi != null) clean.bmi = validBMI(row.wt, row.bmi);
    if (row.bf != null) clean.bf = validateBodyFat(row.bf).bodyFat;
    if (row.source != null && typeof row.source !== "string") clean.source = "import";
    records.push(clean);
  }
  records.sort((a,b) => a.dt.localeCompare(b.dt));
  return { records, invalid, duplicates };
}
