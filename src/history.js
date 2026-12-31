import { limitNote, calculateBMI, filterRecordsByDateRange, recentRange, validateWeight, validateBodyFat, isValidISODate } from "./logic.js";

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

function readExtras(row) {
  const extras={};
  if(typeof row.scale==="string")extras.scale=row.scale.slice(0,32);
  if(row.measured!=null){
    if(typeof row.measured!=="string"||row.measured&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.measured))return null;
    extras.measured=row.measured;
  }
  if(Array.isArray(row.tags))extras.tags=row.tags.filter(x=>typeof x==="string"&&/^#\S+$/.test(x));
  if(typeof row.pinned==="boolean")extras.pinned=row.pinned;
  if(["am","pm"].includes(row.period))extras.period=row.period;
  if(row.alternate!=null){
    const other=row.alternate;
    const fat=validateBodyFat(other.bf);
    if(!extras.period||!validStoredWeight(other.wt)||!fat.valid||typeof (other.note??"")!=="string")return null;
    extras.alternate={wt:other.wt,bf:fat.bodyFat,bmi:validBMI(other.wt,other.bmi),
      note:limitNote(other.note),source:["manual","voice","quick","photo"].includes(other.source)?other.source:"import",
      imageName:typeof other.imageName==="string"?other.imageName.slice(0,255):"",
      createdAt:typeof other.createdAt==="string"&&Number.isFinite(Date.parse(other.createdAt))?other.createdAt:null};
  }
  return extras;
}

const READING_KEYS = ["wt","bmi","bf","note","source","imageName","createdAt"];
const otherPeriod = period => period === "am" ? "pm" : "am";
const has = (row, key) => Object.prototype.hasOwnProperty.call(row, key);

// Fill what a file leaves out from the stored day. Morning is matched with morning
// even if the daily value differs. A stored day without a period counts as morning
// when the file has both readings, as on the AM / PM screen.
function keepMissing(row, stored, absent, absentOther) {
  const next = {...row};
  const period = stored.period || (row.alternate ? "am" : row.period);
  const matched = row.period ? {[period]:stored, [otherPeriod(period)]:stored.alternate} : null;
  for (const key of absent) {
    if (matched && key === "alternate") continue;
    const from = matched && READING_KEYS.includes(key) ? matched[row.period] : stored;
    if (from && has(from,key)) next[key] = from[key];
  }
  const other = matched?.[otherPeriod(row.period)];
  if (other) {
    const keys = absent.includes("alternate") ? READING_KEYS : row.alternate ? absentOther : [];
    if (keys.length) next.alternate = {...next.alternate,
      ...Object.fromEntries(keys.filter(key=>has(other,key)).map(key=>[key,other[key]]))};
  }
  return next;
}

// The last valid row wins within one file. Replacing local records is opt-in.
// heightCm is a number, or a function returning the height on a record date.
export function planImport(current, rows, today, parseErrors = 0, heightCm = null) {
  const local = new Map(current.map(r => [r.dt, r]));
  const incoming = new Map();
  const bmiWarnings = [];
  const variants = new Map(), missing = new WeakMap(), missingOther = new WeakMap(), longNotes = new Set();
  const reasons = new Map();
  let skipped = parseErrors;
  for (const [index,row] of rows.entries()) {
    const fat = validateBodyFat(row?.bf);
    const extras=row&&readExtras(row);
    const invalid = typeof row?.dt !== "string" || !isValidISODate(row.dt) || row.dt > today ? "date"
      : !validStoredWeight(row.wt) ? "weight"
      : (row.bf != null && !["string","number"].includes(typeof row.bf)) || !fat.valid ? "bodyFat"
      : !extras?"alternate":row.note != null && typeof row.note !== "string" ? "note" : null;
    if (invalid) {
      skipped++;
      if (!reasons.has(invalid)) reasons.set(invalid, {first:index+1,count:0});
      reasons.get(invalid).count++;
      continue;
    }
    if (incoming.has(row.dt)) skipped++;
    const height = typeof heightCm === "function" ? heightCm(row.dt) : heightCm;
    const expected = calculateBMI(row.wt, height);
    const bmi = validBMI(row.wt, row.bmi);
    const mismatch = row.bmi != null && (!bmi || (expected && Math.abs(expected - bmi) > 0.11));
    const other = extras.alternate;
    const otherMismatch = other && row.alternate.bmi != null
      && (!other.bmi || (calculateBMI(other.wt, height) && Math.abs(calculateBMI(other.wt, height) - other.bmi) > 0.11));
    if (otherMismatch) other.bmi = null;
    if (mismatch || otherMismatch) bmiWarnings.push(row.dt);
    const record = {
      ...extras,dt: row.dt, wt: row.wt, bf: fat.bodyFat,
      bmi: mismatch ? null : bmi,
      note: limitNote(row.note),
      source: ["manual", "voice", "quick", "photo"].includes(row.source) ? row.source : "import",
      imageName: typeof row.imageName === "string" ? row.imageName.slice(0, 255) : "",
      createdAt: typeof row.createdAt === "string" && Number.isFinite(Date.parse(row.createdAt))
        ? row.createdAt : null,
    };
    if (typeof row.editedAt === "string" && Number.isFinite(Date.parse(row.editedAt))) record.editedAt = row.editedAt;
    if (row.note?.length > 100 || row.alternate?.note?.length > 100) longNotes.add(row.dt);
    const absent = ["bf","note","imageName","source","createdAt","period","alternate","tags","pinned","measured","scale"].filter(k=>!has(row,k));
    missing.set(record,absent);
    missingOther.set(record,row.alternate ? READING_KEYS.filter(k=>k!=="bmi"&&!has(row.alternate,k)) : []);
    if (!variants.has(row.dt)) variants.set(row.dt,[]);
    variants.get(row.dt).push(record);
    incoming.set(row.dt,record);
  }
  const duplicates = [...incoming.keys()].filter(date => local.has(date)).length;
  return {
    bmiWarnings, longNotes, reasons, variants,
    repeated: [...variants.values()].reduce((n,items)=>n+items.length-1,0),
    added: incoming.size - duplicates, duplicates, skipped,
    merge(replace, selections = new Map(), preserveMissing = false) {
      const result = new Map(local);
      for (const [date, row] of incoming) {
        if (!replace && result.has(date)) continue;
        const chosen = variants.get(date)[selections.get(date)] || row;
        result.set(date, preserveMissing && local.has(date)
          ? keepMissing(chosen, local.get(date), missing.get(chosen), missingOther.get(chosen)) : {...chosen});
      }
      return [...result.values()].sort((a, b) => a.dt.localeCompare(b.dt));
    },
  };
}

// Revert earlier keys if a later write fails, e.g. when the device is full.
export function storeChanges(storage, changes, onPartial = () => {}) {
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
    const failed = [];
    for (const [key, value] of previous.reverse()) {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      } catch { failed.push(key); }
    }
    if (failed.length) onPartial(failed);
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
    const extras=readExtras(row);
    if(!extras){invalid++;continue;}
    const clean = {...row,...extras};
    if(!Array.isArray(row.tags))delete clean.tags;
    if(!Array.isArray(row.versions))delete clean.versions;
    if(!extras.period)delete clean.period;
    if (row.bmi != null) clean.bmi = validBMI(row.wt, row.bmi);
    if (row.bf != null) clean.bf = validateBodyFat(row.bf).bodyFat;
    if (row.source != null && typeof row.source !== "string") clean.source = "import";
    records.push(clean);
  }
  records.sort((a,b) => a.dt.localeCompare(b.dt));
  return { records, invalid, duplicates };
}

// Compute once per immutable record array, independently of the search query.
export function indexHistory(rows) {
  const positions = new Map();
  let low = Infinity, high = -Infinity;
  rows.forEach((r,i) => {
    positions.set(r,i);
    low = Math.min(low,r.wt);
    high = Math.max(high,r.wt);
  });
  return { rows, positions, low, high };
}

export function newestPage(rows, page, size) {
  const end = Math.max(0,rows.length - page * size);
  return rows.slice(Math.max(0,end-size),end).reverse();
}

// Keep ascending dates for storage and exports. Ordering is only for the list.
export function selectHistory(rows, f) {
  if (!f.sources.length && !f.note && !f.emptyFat && !f.wMin && !f.wMax && !f.bMin && !f.bMax) return rows;
  return rows.filter(r => {
    if (f.sources.length && !f.sources.includes(r.source || "manual")) return false;
    if (f.note && Boolean(r.note?.trim()) !== (f.note === "yes")) return false;
    if ((f.wMin && r.wt < +f.wMin) || (f.wMax && r.wt > +f.wMax)) return false;
    if (f.emptyFat) return r.bf == null;
    if ((f.bMin || f.bMax) && r.bf == null) return false;
    return !(f.bMin && r.bf < +f.bMin || f.bMax && r.bf > +f.bMax);
  });
}

export function historyPage(rows,page,size,order) {
  if (!order) return newestPage(rows,page,size);
  const sorted = order === "old" ? rows : [...rows].sort((a,b) =>
    (order === "light" ? a.wt-b.wt : b.wt-a.wt) || b.dt.localeCompare(a.dt));
  return sorted.slice(page*size,(page+1)*size);
}

function recordSpan(records) {
  const dates = records.map(r=>r?.dt).filter(d=>typeof d === "string" && isValidISODate(d)).sort();
  return {count:records.length, first:dates[0] ?? null, last:dates.at(-1) ?? null};
}

export function backupPayload({records,profile,settings},mode) {
  const payload = {formatVersion:1,exportedAt:new Date().toISOString(),...recordSpan(records),records:records.map(({versions,...r})=>r)};
  if (mode === "records") return payload;
  payload.profile = {...profile};
  if (mode === "omitName") delete payload.profile.name;
  payload.settings = settings;
  return payload;
}

export function inspectBackup(data) {
  if (data?.formatVersion === undefined) return "legacy";
  if (data.formatVersion !== 1) return "unsupported";
  if (!Array.isArray(data.records)) return "invalid";
  const span = recordSpan(data.records);
  return Object.keys(span).every(key=>data[key] === span[key]) ? "ok" : "mismatch";
}

// User-written settings in a full backup. Each value is checked before it is offered for restore.
export function restorableSettings(settings, today) {
  const result = {};
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) return result;
  const day = value => typeof value === "string" && isValidISODate(value) && value <= today;
  const weight = value => Number.isFinite(value) && validateWeight(value).valid;
  const text = (value, max) => typeof value === "string" && value.trim() ? Array.from(value.trim()).slice(0, max).join("") : "";
  const list = key => (Array.isArray(settings[key]) ? settings[key] : []).filter(item => item && typeof item === "object");
  const notes = settings.weekNotes;
  if (notes && typeof notes === "object" && !Array.isArray(notes)) {
    const valid = Object.entries(notes).filter(([dt, note]) => day(dt) && text(note, 400)).map(([dt, note]) => [dt, text(note, 400)]);
    if (valid.length) result.weekNotes = Object.fromEntries(valid);
  }
  const heights = list("heights").filter(item => day(item.dt) && Number(item.cm) >= 80 && Number(item.cm) <= 250)
    .map(item => ({dt: item.dt, cm: String(Number(item.cm))}));
  if (heights.length) result.heights = heights;
  const events7 = list("events7").filter(item => day(item.dt) && text(item.name, 24)).map(item => ({dt: item.dt, name: text(item.name, 24)}));
  if (events7.length) result.events7 = events7;
  const goal = {
    goalStart: day(settings.goalStart) ? settings.goalStart : "",
    goalMode: ["loss", "maintain", "gain"].includes(settings.goalMode) ? settings.goalMode : "",
    goalBase: weight(settings.goalBase) ? settings.goalBase : null,
    pausedGoal: weight(settings.pausedGoal) ? settings.pausedGoal : null,
    goalHistory: list("goalHistory").filter(item => day(item.start) && day(item.end) && weight(item.target))
      .map(({start, end, target, reached}) => ({start, end, target, ...(day(reached) ? {reached} : {})})),
    goalSteps: list("goalSteps").filter(item => text(item.name, 24) && [item.wt, item.start, item.target].every(weight))
      .map(item => ({name: text(item.name, 24), wt: item.wt, start: item.start, target: item.target, date: day(item.date) ? item.date : ""})),
  };
  if (Object.values(goal).some(value => Array.isArray(value) ? value.length : value)) result.goal = goal;
  return result;
}

// Local entries stay; the backup wins where both have the same date.
export function mergeSettings(current, chosen) {
  const next = {};
  const unique = items => [...new Map(items.map(item => [JSON.stringify(item), item])).values()];
  if (chosen.weekNotes) next.weekNotes = {...current.weekNotes, ...chosen.weekNotes};
  if (chosen.heights) next.heights = [...new Map([...(current.heights || []), ...chosen.heights].map(item => [item.dt, item])).values()]
    .sort((a, b) => a.dt.localeCompare(b.dt));
  if (chosen.events7) next.events7 = unique([...(current.events7 || []), ...chosen.events7]);
  if (chosen.goal) Object.assign(next, chosen.goal, {
    goalHistory: unique([...chosen.goal.goalHistory, ...(current.goalHistory || [])]),
    goalSteps: unique([...(current.goalSteps || []), ...chosen.goal.goalSteps]),
  });
  return next;
}
