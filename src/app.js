import {protectBackup,unlockBackup} from "./backup.js";
import { reportTables, periodComparison, stableRanges, pairedReadingReport } from "./reports.js";
import { restAdjusted, shift, daysBetween, monday, avg, tagsOf, groups, aggregate, refine, bulkChange, revision, splitHistory } from "./review.js";
import { upcoming, usesSlots, configureReminder, verifyReminders } from "./reminder.js";
import { LocalNotifications } from "@capacitor/local-notifications";
import { inspectBackup, backupPayload, indexHistory, historyPage, selectHistory, inspectHistory, planImport, restorableSettings, mergeSettings, storeChanges } from "./history.js";
import { Capacitor } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import {
  STORAGE_KEYS,
  isValidISODate,
  buildRecord,
  calcStats, calculateBMI,
  calcDailyDiff,
  calcGoalProgress,
  calcGoalPrediction,
  calcPeriodSummary,
  calcStreak,
  calcWeightTrend,
  createDefaultProfile,
  createDefaultSettings,
  extractWeightCandidates,
  getBMIStatus,
  isUnderweight,
  calcBMIZoneWeights,
  pickWeightCandidate,
  parseVoiceWeight,
  upsertRecord,
  validateProfile,
  validateBodyFat,
  validateWeight,
  normalizeNumericInput,
  THEME_LIST, pickerValue,
  buildCalendarMonth,
  calcWeeklyRate,
  calcMonthlyStats,
  recentRange,
  filterRecords,
  NOTE_TAGS,
  toggleNoteTag,
  filterRecordsByDateRange,
  calcSourceBreakdown,
  calcDayOfWeekAvg,
  calcWeightStability,
  detectMilestone,
  readingRows,
  csvEscape,
  parseCSVImport,
  calcBodyFatStats,
  calcDaysSinceLastRecord,
  calcTrendForecast,
  calcCalendarChangeMap,
  calcBMIDistribution,
  calcWeightPercentile,
  calcMovingAverages,
  calcGoalMilestones,
  calcRecordingTimeStats,
  calcConsistencyStreak,
  calcDataHealth,
  calcWeekdayVsWeekend,
  calcWeightRangePosition,
  calcTagImpact,
  calcBestPeriod,
  calcWeeklyFrequency,
  calcWeightVelocity,
  calcWeightVariance,
  calcWeightPlateau,
  calcRecordGaps,
  calcMomentumScore,
  calcNextMilestones,
  calcSeasonality,
  calcWeightDistribution,
  calcDayOfWeekChange,
  calcPersonalRecords,
  calcWeightRegression,
  calcBMIHistory,
  calcWeightHeatmap,
  calcStreakRewards,
  calcShareText,
  calcEntryCountByMonth,
  calcDailyFluctuation,
  calcGoalCountdown,
  calcWeekOverWeek,
  calcTrendSummary,
  calcTrackingAnniversary,
  calcWeightConfidence,
  calcMonthlyChange,
  calcWeightSparkline,
  calcDataCompleteness,
  calcPersonalBest,
  calcWeeklyReport,
  buildSampleRecords,
} from "./logic.js";
import { createTranslator } from "./i18n.js";
import { NativeSpeechRecognition, RainbowDevice } from "./native-speech.js";


const app = document.getElementById("app");
// The same page as in docs/app-store-connect-metadata.md. It covers Apple Health and the app lock.
const PRIVACY_POLICY_URL = "https://toukanno.github.io/weight-rainbow/docs/privacy-policy.html";
// Both pages give the adult cut-offs that the app uses (18.5, 25, 30).
const BMI_SOURCES = [
  ["bmi.source.categories", "https://apps.who.int/nutrition/landscape/help.aspx?menu=0&helpid=420"],
  ["bmi.source.obesity", "https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight"],
];
const APP_VERSION = typeof __RAINBOW_VERSION__ === "undefined" ? "dev" : __RAINBOW_VERSION__;
// A saved Graph start tab renders the weekly report during initialization.
const RIBBON_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#0ea5e9", "#6366f1", "#a855f7"];

// Inline HTML escape for error handlers (escapeAttr may not be available yet)
function escHtml(s) { return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

// Global error handler to prevent white screen
window.onerror = function(msg, src, line, col, err) {
  console.error("[WeightRainbow] Uncaught error:", msg, "at", src, line, col, err);
  if (app && !app.innerHTML.trim()) {
    app.innerHTML = `<div style="padding:40px 20px;text-align:center;font-family:system-ui;">
      <h2 style="color:#dc2626;">エラーが発生しました / An error occurred</h2>
      <p style="color:#666;margin:12px 0;">${escHtml(msg)}</p>
      <p style="color:#999;font-size:0.8rem;">Line ${line}:${col}</p>
      <button onclick="location.reload()" style="margin-top:16px;padding:8px 24px;border-radius:8px;border:none;background:#ff5f6d;color:#fff;font-size:1rem;">再読み込み / Reload</button>
    </div>`;
  }
};
window.addEventListener("unhandledrejection", function(e) {
  console.error("[WeightRainbow] Unhandled rejection:", e.reason);
});
const isNativePlatform = Capacitor.isNativePlatform();
const BrowserSpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const supportsSpeech = isNativePlatform || Boolean(BrowserSpeechRecognition && "processLocally" in BrowserSpeechRecognition.prototype);
const supportsTextDetection = isNativePlatform || "TextDetector" in window;
let ocrMarks=new Map(),ocrHighlight=null;
// supportsTextDetection controls OCR availability

const snapshot = new Map();
let blocked = 0, conflict = false;
let pageIndex = 0;
let state = loadState();
let settingsDraft = {...state.settings};
let indexed;
let explicitDate = false;
let partialRollback = false;
let profileDraft = {...state.profile};
function lang(ja, en) { return state.settings.language === "ja" ? ja : en; }
let t = createTranslator(state.settings.language);
let recognition = null;
let voiceActive = false;
let voiceSession = 0, photoSession = 0, importSession = 0;
let listening = false;
let reminderNotified = "";
let rangeTimer;
let weightSource = "manual";
let voiceTranscript = "",voiceChoices=[],voiceClock=null,lastSpoken=0,voiceStart=0;
let voiceCandidate = null;
let imagePreviewUrl = "";
let detectedWeights = [];
let activeEntryMode = "manual";
let lastUndoState = null;
let undoTimer = null;
let statusMessage = "";
let statusKind = "ok";
let showAllRecords = false;
let quickWeight = 65.0;
let rainbowVisible = false;
let activeTab = "input"; // "input" | "graph" | "calendar" | "records" | "settings"
let rainbowDetail = "";
let summaryPeriod = "week";
let chartPeriod = "all"; // "7", "30", "90", "all"
let reminderTimer = null;
let goalDraft = state.settings.goalWeight ?? "";
let reminderDraft = { ...state.settings };
let savingReminder = false;
let reminderQueue = Promise.resolve();
let calendarYear = new Date().getFullYear();
let calendarMonth = new Date().getMonth();
let showMonthlyStats = false;
let showAdvancedAnalytics = false;
let recordSearchQuery = "";
let extraFilters = {sources:[]};
let recordDateFrom = "";
let recordDateTo = "";
let sampleMode = false;
let sampleBackup = null;


// Initialize quick weight from last record
{
  const lastRecord = state.records[state.records.length - 1];
  if (lastRecord) {
    quickWeight = lastRecord.wt;
    const tenths = Math.round(lastRecord.wt * 10);
    state.form.pickerInt = Math.floor(tenths / 10);
    state.form.pickerDec = tenths % 10;
    state.form.weight = Number.isInteger(lastRecord.wt*10)?(tenths / 10).toFixed(1):lastRecord.wt.toFixed(2);
  }
}

let simpleRevealed=false;
let graphFilter=null, compareStart=null,heatDate="",weekFocus="",oldImage="",recentRect=null;
let lastSavedDay="", customRange=null, grouping="", chosenDays=new Set();
if(["graph","settings","records","calendar"].includes(state.settings.startTab))activeTab=state.settings.startTab;
if(["photo","voice"].includes(state.settings.startMode))activeEntryMode=state.settings.startMode;
// First-launch language selection
try {
  if (!window.localStorage.getItem(STORAGE_KEYS.firstLaunchDone)) {
    showFirstLaunchModal();
  } else {
    render();
  }
} catch (e) {
  console.error("[WeightRainbow] Init error:", e);
  app.innerHTML = `<div style="padding:40px 20px;text-align:center;font-family:system-ui;">
    <h2 style="color:#dc2626;">${t("error.init")}</h2>
    <p style="color:#666;margin:12px 0;">${escHtml(e.message)}</p>
    <button onclick="location.reload()" style="margin-top:16px;padding:8px 24px;border-radius:8px;border:none;background:#ff5f6d;color:#fff;font-size:1rem;">${t("error.reload")}</button>
  </div>`;
}

removeExpired();
// Initialize reminder system
initReminder();
if(isNativePlatform) LocalNotifications.addListener("localNotificationActionPerformed",e=>{
  if(e.notification?.id>=90401&&e.notification.id<=90449){
    if(sampleMode)exitSampleMode();
    activeTab="input";state.form.date=todayLocal();explicitDate=false;render();window.scrollTo(0,0);
  }
});
if(isNativePlatform){
  window.addEventListener("rainbow-entry",consumeEntry);
  void consumeEntry();
}
checkReminderPermission();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {stopVoice();if(simpleRevealed&&state.settings.simpleHome){simpleRevealed=false;render();}}
  else { syncDate(); refreshReminder(); checkReminderPermission(); }
});

function syncDate() {
  if (explicitDate || state.form.date === todayLocal() || !app.querySelector("main")) return;
  state.form.date = todayLocal();
  if (activeTab === "input") render();
}
setInterval(syncDate, 30000);

// Auto dark mode: listen for system theme changes
function applySystemTheme() {
  if (!window.matchMedia) return;
  const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  if (state.settings.autoTheme) {
    document.body.dataset.theme = isDark ? "midnight" : state.settings.theme;
  }
}
if (window.matchMedia) {
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const handleThemeChange = () => {
    if (state.settings.autoTheme) { applySystemTheme(); render(); }
  };

  if (typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", handleThemeChange);
  } else if (typeof mediaQuery.addListener === "function") {
    mediaQuery.addListener(handleThemeChange);
  }
  applySystemTheme();
}

function loadState() {
  const history = inspectHistory(safeParse(STORAGE_KEYS.records, []));
  blocked += history.invalid + history.duplicates;
  const profile = safeParse(STORAGE_KEYS.profile, {});
  if (!validateProfile(profile).valid) profile.heightCm = profile.age = "";
  const transfer=safeParse(STORAGE_KEYS.transfer,{});
  for(const k of ["log","trash","dates","copies"])if(transfer[k]!=null)transfer[k]=Array.isArray(transfer[k])?transfer[k].filter(Boolean):[];
  if(typeof transfer.at!=="string")delete transfer.at;
  const settings={...createDefaultSettings(),...safeParse(STORAGE_KEYS.settings,{})};
  for(const key of ["goalHistory","reminderDays","filePresets","tagPrefs","heights","goalSteps","events7","areas"])if(!Array.isArray(settings[key]))delete settings[key];
  for(const k of ["tagPrefs","heights","filePresets","goalSteps","events7","areas"])if(settings[k])settings[k]=settings[k].filter(x=>x&&typeof x==="object");
  if(settings.goalHistory)settings.goalHistory=settings.goalHistory.filter(x=>x&&typeof x==="object");
  for(const key of ["fixedAxis","band"]){
    const range=settings[key];
    if(!Number.isFinite(range?.low)||!Number.isFinite(range?.high)||range.low>=range.high)delete settings[key];
  }
  return {
    transfer,
    draft:safeParse(STORAGE_KEYS.draft,{}),
    records: history.records,
    profile: { ...createDefaultProfile(), ...profile },
    settings,
    form: {
      weight: "",
      date: todayLocal(),
      imageName: "",
      pickerInt: 65,
      pickerDec: 0,
      bodyFat: "",
      note: "",
    },
  };
}

function safeParse(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    snapshot.set(key, raw);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    if (value && typeof value === "object" && Array.isArray(value) === Array.isArray(fallback)) return value;
  } catch { /* Preserve malformed data for recovery. */ }
  blocked++;
  return fallback;
}

function persist(next = state, keys = ["settings"], recovery = false) {
  if (sampleMode) return false; // Sample data must never reach storage.
  if ((blocked && !recovery) || conflict) return false;
  try {
    for (const [key, raw] of snapshot) {
      if (window.localStorage.getItem(key) !== raw) {
        conflict = true;
        return false;
      }
    }
    const changes = Object.fromEntries(keys.map(key => [STORAGE_KEYS[key], next[key]]));
    if (!storeChanges(window.localStorage, changes, () => {
      partialRollback = conflict = true;
    })) return false;
    for (const [key, value] of Object.entries(changes)) snapshot.set(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

async function exportForRecovery() {
  try {
    await downloadFile(JSON.stringify(Object.fromEntries(snapshot)), "rainbow-original.json", "application/json");
  } catch (error) {
    if (error.name !== "AbortError") setStatus(t("export.error"), "error");
    return;
  }
  if (conflict || snapshot.size < 5) return;
  const repairs = {};
  const choices = [];
  for (const key of ["profile", "settings", "records","draft","transfer"]) {
    const raw = snapshot.get(STORAGE_KEYS[key]);
    if (raw === null) continue;
    let value;
    try { value = JSON.parse(raw); } catch { value = null; }
    if (!value || typeof value !== "object" || Array.isArray(value) !== (key === "records")) {
      repairs[key] = ["draft","transfer"].includes(key)?{}:key === "records" ? [] : key === "profile" ? createDefaultProfile() : createDefaultSettings();
      continue;
    }
    if (key !== "records") continue;
    const {records, invalid, duplicates} = inspectHistory(value);
    if (!invalid && !duplicates) continue;
    repairs.records = records;
    const groups = new Map();
    for (const [index, row] of records.entries()) {
      if (!groups.has(row.dt)) groups.set(row.dt, []);
      groups.get(row.dt).push(index);
    }
    for (const [date, indices] of groups) {
      if (indices.length < 2) continue;
      choices.push(`<fieldset><legend>${date} · ${lang("残す記録を選択","Choose entry to keep")}</legend>
        ${indices.map(i => `<label class="replace-option"><input required type="radio" name="${date}" value="${i}">${records[i].wt}kg · ${records[i].bf ?? "—"}% · ${escapeAttr(records[i].note || "")}</label>`).join("")}</fieldset>`);
    }
  }
  const keys = Object.keys(repairs);
  if (!keys.length) return;
  openSheet(lang("データの修復","Data recovery"), `
    <p>${lang("修復対象","Affected")} · ${keys.join(", ")}</p>
    <p>${lang("読み込めない項目は初期化します。無効な行と選ばなかった重複行は削除されます。元データの保存を確認してから進んでください。","Unreadable sections will reset. Invalid rows and unselected duplicates will be removed. Verify the original file was saved first.")}</p>
    ${choices.join("")}
    <label class="replace-option"><input required type="checkbox">${lang("元データを保存しました","I saved the original data")}</label>
  `, lang("修復して再読み込み","Repair and reload"), fields => {
    const next = {...repairs};
    if (next.records) next.records = next.records.filter((row,i) => !fields.has(row.dt) || fields.get(row.dt) === String(i));
    if (!persist(next, keys, true)) return t("status.storageError");
    location.reload();
  });
}

function applyRestored(profile, settings) {
  if (profile) {
    state.profile = profile;
    profileDraft = {...profile};
  }
  if (settings) {
    state.settings = settings;
    settingsDraft = {...settings};
    goalDraft = settings.goalWeight ?? "";
    reminderDraft = {...settings};
    t = createTranslator(settings.language);
  }
}

function commitRecords(records, profile, settings, transfer) {
  const keys = ["records"];
  if (profile) keys.push("profile");
  if (settings) keys.push("settings");
  if(transfer)keys.push("transfer");
  if (!persist({ records, profile, settings,transfer }, keys)) {
    setStatus(t("status.storageError"), "error");
    return false;
  }
  lastSavedDay="";chosenDays.clear();compareStart=null;
  lastUndoState = { transfer:transfer?state.transfer:null, records: state.records, quickWeight, settings: settings ? state.settings : null, applied:settings, profile: profile ? state.profile : null };
  if(transfer)state.transfer=transfer;
  state.records = records;
  applyRestored(profile, settings);
  refreshReminder();
  quickWeight = records.at(-1)?.wt ?? 65;
  return true;
}

function showFirstLaunchModal() {
  document.body.dataset.theme = "prism";
  app.innerHTML = `
    <div class="lang-modal-overlay">
      <div class="lang-modal" role="dialog" aria-modal="true" aria-labelledby="langModalTitle">
        <div style="font-size:2.4rem;margin-bottom:8px;" aria-hidden="true">🌈</div>
        <h2 id="langModalTitle">ようこそ / Welcome</h2>
        <p>言語を選択してください<br>Choose your language</p>
        <p class="helper">日付と体重を入力して保存し、履歴で確認。記録は端末内に残ります。設定からJSONで退避できます。<br>Enter date and weight, save, then check History. Data stays on this device. Export JSON in Settings.</p>
        <details><summary>機種変更 / Move devices</summary><p>旧端末の設定でJSONを保存し、新端末の設定から読み込み、履歴の件数と期間を確認します。<br>Export JSON in Settings on the old device. Import on the new device, then check history counts and dates.</p></details>
        <div class="lang-modal-buttons">
          <button type="button" data-lang="ja"><span class="lang-badge" aria-hidden="true">あ</span><span class="lang-flag" aria-hidden="true">🇯🇵 </span>日本語</button>
          <button type="button" data-lang="en"><span class="lang-badge" aria-hidden="true">A</span><span class="lang-flag" aria-hidden="true">🇬🇧 </span>English</button>
        </div>
      </div>
    </div>
  `;
  app.querySelector(navigator.language?.startsWith("ja")?'[data-lang="ja"]':'[data-lang="en"]')?.focus();
  app.querySelectorAll("[data-lang]").forEach((button) => {
    button.addEventListener("click", () => {
      const settings = {...state.settings, language:button.dataset.lang};
      if (!persist({settings,firstLaunchDone:1}, ["settings","firstLaunchDone"])) {
        if (blocked || conflict) return render();
        let error = app.querySelector('[role="alert"]');
        if (!error) {
          error = document.createElement("p");
          error.setAttribute("role","alert");
          button.parentElement.after(error);
        }
        error.textContent = createTranslator(settings.language)("status.storageError");
        return;
      }
      applyRestored(null, settings);
      showWelcomeScreen();
    });
  });
}

function showWelcomeScreen() {
  app.innerHTML = `
    <div class="lang-modal-overlay"><div class="lang-modal" role="dialog" aria-modal="true" aria-labelledby="welcomeTitle">
      <div style="font-size:2.4rem;margin-bottom:8px;" aria-hidden="true">🌈</div>
      <h2 id="welcomeTitle">${t("welcome.title")}</h2>
      <p>${t("welcome.body")}</p>
      <div class="lang-modal-buttons">
        <button type="button" data-welcome="sample">${t("welcome.sample")}</button>
        <button type="button" data-welcome="start">${t("welcome.start")}</button>
      </div>
    </div></div>`;
  app.querySelectorAll("[data-welcome]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.welcome === "sample") enterSampleMode();
      else {
        activeTab = "input";
        render();
        if (isNativePlatform) void consumeEntry();
      }
    });
  });
}

function enterSampleMode() {
  if (sampleMode) return;
  stopCapture();
  sampleBackup = {records: state.records, profile: state.profile, settings: state.settings, form: {...state.form}, quickWeight, activeTab};
  sampleMode = true;
  state.records = buildSampleRecords(todayLocal());
  applyRestored({...state.profile, heightCm: 170},
    {...state.settings, goalWeight: 68, goalStart: "", goalMode: "", goalBase: null, goalSteps: [], heights: []});
  quickWeight = state.records.at(-1).wt;
  Object.assign(state.form, pickerValue(quickWeight));
  resetViews();
  activeTab = "graph";
  render();
}

function exitSampleMode() {
  if (!sampleMode || !sampleBackup) return;
  stopCapture();
  const backup = sampleBackup;
  sampleMode = false;
  sampleBackup = null;
  state.records = backup.records;
  applyRestored(backup.profile, backup.settings);
  state.form = backup.form;
  quickWeight = backup.quickWeight;
  activeEntryMode = weightSource = "manual";
  resetViews();
  activeTab = backup.activeTab || "input";
  statusMessage = "";
  render();
}

// Filters and selections from one data set must not carry over to the other.
function resetViews() {
  recordDateFrom = recordDateTo = recordSearchQuery = "";
  extraFilters = {sources: []};
  pageIndex = 0;
  chosenDays.clear();
  customRange = graphFilter = compareStart = null;
  lastSavedDay = grouping = heatDate = weekFocus = "";
}

function sampleReadonly() {
  if (sampleMode) setStatus(t("sample.readonly"), "error");
  return sampleMode;
}

let statusClearTimer = null;
function setStatus(message, kind = "ok") {
  if (sampleMode && message === t("status.storageError")) message = t("sample.readonly");
  statusMessage = message;
  statusKind = kind;
  clearTimeout(statusClearTimer);
  if (kind === "ok" && message && !lastUndoState) {
    statusClearTimer = setTimeout(() => {
      statusMessage = "";
      document.getElementById("feedback")?.remove();
    }, 4000);
  }
  render();
}

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function recordCount(n) {
  return lang(n + "件", n + (n === 1 ? " record" : " records"));
}

function formatWeight(weight) {
  if(state.settings.displayUnit==="lb")return (Number(weight)/0.45359237).toFixed(2)+" lb";
  return Number(weight).toFixed(Number.isInteger(Number(weight)*10)?1:2)+"kg";
}

function latestIsUnderweight() {
  const latest = state.records.at(-1);
  return Boolean(latest) && isUnderweight(latest.wt, heightFor(latest.dt), latest.bmi);
}

function renderBMINote() {
  return `
    <div class="bmi-note">
      <p>${t("hero.disclaimer")}</p>
      <p>${t("bmi.source.label")} ${BMI_SOURCES.map(([key, url]) => `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${t(key)}</a>`).join(" ")}</p>
    </div>`;
}

function formatBMI(bmi) {
  return bmi ? bmi.toFixed(1) : t("chart.none");
}

function formatNote(note) {
  const word=recordSearchQuery.trim();
  if(word&&note.toLowerCase().includes(word.toLowerCase())&&!word.startsWith("#")){
    const escaped=word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    return note.split(new RegExp("("+escaped+")","ig")).map((s,i)=>i%2?"<mark>"+escapeAttr(s)+"</mark>":escapeAttr(s)).join("");
  }
  return escapeAttr(note).replace(/#([\w\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF66-\uFF9F]+)/g, '<button type="button" class="note-hashtag chip" data-find-tag="#$1">#$1</button>');
}

function getMotivationalMessage(streak, trend, records, goalProgress) {
  if (records.length === 1) return t("motivation.firstRecord");
  const praiseLoss = !latestIsUnderweight();
  if (goalProgress && goalProgress.remaining > 0 && goalProgress.remaining <= 2 && (praiseLoss || state.settings.goalWeight > records.at(-1).wt)) return t("motivation.goalClose");
  const lossGoal = state.settings.goalMode!=="maintain" && state.settings.goalWeight != null && state.settings.goalWeight < goalRows()[0]?.wt;
  if (praiseLoss && lossGoal && records.length >= 2) {
    const weights = records.map((r) => r.wt);
    const latest = weights[weights.length - 1];
    const allTimeMin = Math.min(...weights.slice(0, -1));
    if (latest < allTimeMin) return t("motivation.newRecord");
  }
  if (streak >= 30) return t("motivation.streak30");
  if (streak >= 14) return t("motivation.streak14");
  if (streak >= 7) return t("motivation.streak7");
  if (streak >= 3) return t("motivation.streak3");
  if (praiseLoss && lossGoal && trend === "down") return t("motivation.trendDown");
  return "";
}

function chartPanel(plotted) {
  const chartStats = calcStats(plotted, state.profile);
  const goalWeight = validateWeight(state.settings.goalWeight).weight;
  return `<section class="panel" id="historyChart">
          <div class="section-header">
            <div>
              <h2>${t("section.chart")}</h2>
              <p>${chartStats?.latestDate ?? t("chart.empty")}</p>
            </div>
            ${plotted.length ? `<button type="button" class="btn secondary" data-action="share-chart">${t("share.chart")}</button>` : ""}
          </div>
          <div class="summary-tabs" style="margin-bottom:10px;" role="tablist" aria-label="${t("section.chart")}">
            <button type="button" class="summary-tab ${!customRange && chartPeriod === "7" ? "active" : ""}" data-chart-period="7" role="tab" aria-selected="${!customRange && chartPeriod === "7"}">${t("chart.period.7")}</button>
            <button type="button" class="summary-tab ${!customRange && chartPeriod === "30" ? "active" : ""}" data-chart-period="30" role="tab" aria-selected="${!customRange && chartPeriod === "30"}">${t("chart.period.30")}</button>
            <button type="button" class="summary-tab ${!customRange && chartPeriod === "90" ? "active" : ""}" data-chart-period="90" role="tab" aria-selected="${!customRange && chartPeriod === "90"}">${t("chart.period.90")}</button>
            <button type="button" class="summary-tab ${!customRange && chartPeriod === "all" ? "active" : ""}" data-chart-period="all" role="tab" aria-selected="${!customRange && chartPeriod === "all"}">${t("chart.period.all")}</button>
          </div>
          ${graphControls(plotted)}
          <canvas id="chart" tabindex="0" aria-describedby="chartHelp chartTooltip" width="960" height="${state.settings.chartStyle === "compact" ? 220 : 320}" role="img" aria-label="${t("section.chart")} · ${customRange?escapeAttr([customRange.from,customRange.to].join(" – ")):t("chart.period." + chartPeriod)}${chartStats ? ` — ${chartStats.latestWeight.toFixed(1)}kg, ${t("chart.change")}: ${chartStats.change > 0 ? "+" : ""}${chartStats.change.toFixed(1)}kg, ${recordCount(plotted.length)}` : ""}"></canvas>
          <p id="chartHelp" class="helper">${lang("点から30px以内をタップ、または左右キーで記録を確認できます。","Tap within 30 px of a point or use the arrow keys to inspect records.")}</p>
          <p class="helper">${lang("点線は未記録日をまたぐ区間です。","Dotted segments cross missing days.")}</p>
          <details id="table7" class="options7"><summary>${lang("数値表","Data table")}</summary><div class="scroll7"></div></details>
          <details id="body7" class="options7"><summary>${lang("体組成の推移","Body composition")}</summary><div></div></details>
          ${grouping?"":`<button type="button" hidden class="chip" id="editPoint">${t("records.edit")}</button>`}
          <div id="chartTooltip" class="chart-tooltip" role="tooltip" aria-live="polite" style="display:none;"></div>
          ${plotted.length ? `<div class="chart-legend">
            <span class="chart-legend-item"><span class="chart-legend-line gradient"></span>${t("chart.legend.weight")}</span>
            <span data-line="average" class="chart-legend-item"><span class="chart-legend-line dashed accent3"></span>${escapeAttr(state.settings.averageWindow||7)+lang("件移動平均","-entry moving average")}</span>
            ${!state.settings.logOnly&&Number.isFinite(goalWeight) ? `<span data-line="goal" class="chart-legend-item"><span class="chart-legend-line dashed ok"></span>${t("chart.legend.goal")}</span>` : ""}
            <span data-line="forecast" class="chart-legend-item"><span class="chart-legend-line dashed accent2"></span>${t("chart.legend.forecast")}</span>
          </div>` : ""}
          <div class="stat-grid">
            ${renderStat(t("chart.latest"), chartStats ? formatWeight(chartStats.latestWeight) : "--")}
            ${renderStat(t("chart.min"), chartStats ? formatWeight(chartStats.minWeight) : "--")}
            ${renderStat(t("chart.max"), chartStats ? formatWeight(chartStats.maxWeight) : "--")}
            ${renderStat(t("chart.avg"), chartStats ? formatWeight(chartStats.avgWeight) : "--")}
          </div>
          ${plotted.length && state.profile.heightCm && !state.settings.logOnly ? `<p class="helper">${t("chart.bmiZones")}</p>${renderBMINote()}` : ""}
        </section>`;
}

function bindChart() {
  const panel = app.querySelector("#historyChart");
  if (!panel) return;
  graphEvents(panel);
  panel.querySelector("#body7").ontoggle=e=>{e.target.lastElementChild.innerHTML=e.target.open?bodyCharts():"";if(e.target.open)bindBodyCharts(e.target);};
  panel.querySelector('[data-action="share-chart"]')?.addEventListener("click", shareChart);
  panel.querySelectorAll("[data-chart-period]").forEach(button => {
    button.onclick = () => {
      graphFilter=null;customRange=null;
      chartPeriod = button.dataset.chartPeriod;
      const plotted = graphRows();
      panel.outerHTML = chartPanel(plotted);
      bindChart();
      drawChart(plotted);
      app.querySelector(`[data-chart-period="${chartPeriod}"]`)?.focus({preventScroll:true});
    };
  });
}

function render() {
  clearTimeout(rangeTimer);
  try {
  document.documentElement.lang = state.settings.language;
  document.documentElement.style.fontSize=([115,130].includes(+state.settings.fontScale)?state.settings.fontScale:100)+"%";
  for(const k of ["contrast","compact","stickySave","colorSource"])document.body.classList.toggle(k,!!state.settings[k]);
  document.title = t("app.title");
  const manifest=document.querySelector('link[rel="manifest"]');
  const path=state.settings.language==="en"?"./manifest.en.webmanifest":"./manifest.webmanifest";
  if(manifest&&manifest.getAttribute("href")!==path)manifest.href=path;
  const description = document.querySelector('meta[name="description"]');
  if (description) description.setAttribute("content", t("app.description"));
  document.body.dataset.theme = state.settings.theme;
  applySystemTheme();
  // Update browser theme-color to match current theme accent
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim();
    if (accent) themeColor.setAttribute("content", accent);
  }

  const plotted = activeTab === "graph" ? graphRows() : [];
  const stats = activeTab === "input" ? calcStats(state.records, state.profile) : null;
  const dailyDiff = activeTab==="input"&&!state.settings.logOnly?calcDailyDiff(state.records):null;
  const goalWeight = validateWeight(state.settings.goalWeight).weight;
  const goalProgress = state.settings.logOnly?null:calcGoalProgress(goalRows(), goalWeight);
  const goalPrediction = activeTab!=="settings"||state.settings.logOnly||state.settings.noForecast||state.settings.goalMode==="maintain"?null:calcGoalPrediction(goalRows(), goalWeight);
  const goalMilestones = activeTab!=="settings"?null:calcGoalMilestones(goalRows(), goalWeight);
  const periodDays = summaryPeriod === "week" ? 7 : 30;
  const periodSummary = activeTab==="graph"?calcPeriodSummary(state.records, periodDays):null;
  const streak = activeTab==="input"?calcStreak(state.records):0;
  const trend = activeTab==="input"&&!state.settings.logOnly?calcWeightTrend(state.records):null;
  const weeklyRate = activeTab==="graph"?calcWeeklyRate(state.records):null;
  const motivation = state.settings.logOnly||state.settings.quiet||state.settings.noGoal?"":getMotivationalMessage(streak, trend, state.records, goalProgress);
  const daysSinceLast = activeTab==="input"?calcDaysSinceLastRecord(state.records):null;
  // Duplicate date warning
  const selectedDate = state.form.date || todayLocal();
  const existingRecord = activeTab==="input"?state.records.find((r) => r.dt === selectedDate):null;

  app.innerHTML = `
    ${state.settings.simpleHome&&!simpleRevealed&&activeTab==="input"&&!state.settings.hideNumbers?`<div class="cover7"><p>${state.records.some(r=>r.dt===todayLocal())?lang("本日記録済み","Recorded today"):lang("本日未記録","No entry today")}</p>${cmd("reveal7","開く","Open")}</div>`:""}
    ${state.settings.hideNumbers?`<div class="cover7">${cmd("uncover","タップして表示","Tap to show")}</div>`:""}
    <main class="app-shell tab-layout" ${state.settings.hideNumbers||state.settings.simpleHome&&!simpleRevealed&&activeTab==="input"?"inert aria-hidden=true":""}>
      ${activeTab === "input" ? "" : `<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">${t("tab." + activeTab)}</h1>`}
      ${sampleMode ? `<div class="sample-banner" role="status"><span>🌈 ${t("sample.banner")}</span><button type="button" class="btn secondary" data-action="exit-sample">${t("sample.exit")}</button></div>` : ""}
      <!-- Tab Content -->
      ${activeTab === "input" ? `
      <div class="tab-page tab-input">
        ${backupDue()}
        ${homeReview()}${releaseNotes(true)}
        <!-- Mini status header -->
        <div class="input-header">
          <h1 class="input-title">${t("app.title")}</h1>
          ${stats ? `<div class="input-current-weight">${formatWeight(stats.latestWeight)}</div>` : ""}
          ${dailyDiff ? `<div class="input-diff ${dailyDiff.diff > 0 ? "positive" : dailyDiff.diff < 0 ? "negative" : "zero"}">${dailyDiff.diff > 0 ? "+" : ""}${dailyDiff.diff.toFixed(1)} kg</div>` : ""}
          <div class="input-meta-row">
            ${streak > 0 ? `<span class="streak-badge-sm${streak >= 7 ? " rainbow" : ""}">${streak >= 7 ? "🌈" : "🔥"} ${streak}${t("streak.days")}</span>` : ""}
            ${trend ? `<details><summary class="trend-sm ${trend}">${trend === "down" ? "📉" : trend === "up" ? "📈" : "➡️"} · 7${t("sht.days")}</summary>${[7,30,90].map(n=>{
              const rows=state.records.filter(r=>r.dt>=shift(todayLocal(),1-n));
              return rows.length<2?"":`<p>${n}${t("sht.days")} · ${recordCount(rows.length)} · ${rows[0].dt} → ${rows.at(-1).dt} · ${signedWeight(rows.at(-1).wt-rows[0].wt)}</p>`;
            }).join("")}</details>` : ""}
            ${daysSinceLast !== null && daysSinceLast >= 1 ? `<span class="freshness-sm">${daysSinceLast === 1 ? t("freshness.yesterday") : t("freshness.days").replace("{days}", daysSinceLast)}</span>` : ""}
          </div>
          ${daysSinceLast>=7?`<p>${lang("今日からまた記録できます。","Ready whenever you want to resume.")}</p>`:""}
          ${motivation ? `<p class="motivation-sm">${motivation}</p>` : ""}
          ${!state.records.length ? `<button type="button" class="btn secondary" data-action="enter-sample">${t("empty.sampleCta")}</button>` : ""}
        </div>
        ${renderWeeklySummaryCard()}

        <!-- Entry section -->
        <section class="panel">
          <div class="tab-row" role="tablist" aria-label="${t("section.entry")}">
            ${renderTab("manual", "✏️ " + t("entry.manual"))}
            ${renderTab("voice", "🎤 " + t("entry.voice"))}
            ${renderTab("photo", "📷 " + t("entry.photo"))}
          </div>

          <div class="entry-layout">
            <div class="field weight-field-main">
              <div class="weight-heading">
                <label for="numberWeight">${t("entry.weight")}</label>
                <input id="numberWeight" type="text" inputmode="decimal" maxlength="7" autocomplete="off" placeholder="65.0" value="${escapeAttr(state.form.weight)}">
              </div>
              <div class="weight-picker">
                <select id="pickerInt" name="pickerInt" aria-label="${t("picker.integer")}">
                  ${renderPickerIntOptions(state.form.pickerInt)}
                </select>
                <span class="picker-dot" aria-hidden="true">.</span>
                <select id="pickerDec" name="pickerDec" ${state.form.pickerInt === 300 ? "disabled" : ""} aria-label="${t("picker.decimal")}">
                  ${renderPickerDecOptions(state.form.pickerDec)}
                </select>
                <span class="picker-unit">${t("picker.kg")}</span>
              </div>
              <small id="weightHint" aria-live="polite"></small>
              ${!state.records.length ? `<p class="helper">${t("picker.example")}</p>` : ""}
            </div>
            <div class="input-grid">
              <div class="field">
                <label for="recordDate">${t("entry.date")}</label>
                <input id="recordDate" name="date" type="date" value="${escapeAttr(state.form.date)}" max="${todayLocal()}" />
                <div class="date-shortcuts">
                  <button type="button" class="date-shortcut" data-offset="-1" aria-label="${lang("前日","Previous day")}">−1</button>
                  <button type="button" class="date-shortcut" data-offset="1" aria-label="${lang("翌日","Next day")}" ${state.form.date >= todayLocal() ? "disabled" : ""}>+1</button>
                  <button type="button" class="date-shortcut" data-date-shortcut="today">${t("diff.today")}</button>
                  <button type="button" class="date-shortcut" data-date-shortcut="yesterday">${t("diff.yesterday")}</button>
                </div>
              </div>
              <div class="field" ${state.settings.hideFat?'style="display:none"':""}>
                <label for="bodyFat">${t("bodyFat.label")}</label>
                <input id="bodyFat" name="bodyFat" inputmode="decimal" autocomplete="off" placeholder="${escapeAttr(t("bodyFat.hint"))}" value="${escapeAttr(state.form.bodyFat)}" />
              </div>
            </div>
            <div class="field">
              <label for="entryNote">${t("entry.note")} <small id="noteLeft">${100-state.form.note.length}/100</small></label>
              <textarea id="entryNote" name="note" rows="2" maxlength="100" placeholder="${escapeAttr(t("entry.noteHint"))}">${escapeAttr(state.form.note)}</textarea>
              <label>${lang("追加タグ（本文と別）","Separate tags")}<input id="tags7" maxlength="300" placeholder="#tag" value="${escapeAttr(state.form.tags)}"></label>
              <label>${lang("測定時刻（任意）","Measured at (optional)")}<input type="time" id="measured7" value="${escapeAttr(state.form.measured)}"></label>
              <label>${lang("使用した体重計（任意）","Scale (optional)")}<select id="scale7">${scaleOptions(state.form.scale)}</select></label>
              ${entryExtras()}
              <div class="note-tags-row" role="group" aria-label="${t("note.tags")}">
                ${tagOptions().map(({key:tag,label}) => {
                  const active = (state.form.note || "").split(/\s+/).includes(`#${tag}`);
                  return `<button type="button" class="note-tag${active ? " active" : ""}" data-note-tag="${escapeAttr(tag)}" aria-pressed="${active}">${escapeAttr(label)}</button>`;
                }).join("")}
              </div>
            </div>

            <div class="voice-box ${activeEntryMode === "voice" ? "" : "hidden"}">
              <h2>${t("entry.voice")}</h2>
              <p>${supportsSpeech ? isNativePlatform ? t("entry.voiceHint") : lang("音声の処理先はブラウザによって異なり、外部サービスに送信されることがあります。","Your browser may send audio to an external speech service.") : t("entry.voiceUnsupported")}</p>
              <p class="helper">${t("voice.example")}</p>
              <div class="row" style="margin-top: 12px;">
                <button type="button" class="btn secondary" data-action="toggle-voice" aria-pressed="${voiceActive}" ${supportsSpeech ? "" : "disabled"}>
                  ${voiceActive ? t("entry.voiceStop") : t("entry.voiceStart")}
                </button>
                ${voiceActive ? `<span class="voice-active-indicator" role="status" aria-live="polite">${t("status.listening")}</span>` : ""}
              </div>
              <label class="toggle7"><input type="checkbox" id="decimalSpeech" ${state.settings.decimalSpeech?"checked":""}>${lang("小数部だけを話す（1〜2桁）","Speak only 1–2 fractional digits")} · ${Math.floor(+state.form.weight||state.form.pickerInt)} kg</label>
              ${voiceActive?`<output id="voiceTime"></output>`:""}
              ${voiceChoices.filter(w=>w!==voiceCandidate).map(w=>`<button class="chip" type="button" data-voice-wt="${w}">${w} kg · ${lang("確定","Use")}</button>`).join("")}
              ${cmd("manual","手入力に戻る","Back to manual")}
              <div class="voice-transcript" role="status" aria-live="polite">${escapeAttr(voiceTranscript || t("entry.lastVoice"))}</div>
              ${voiceTranscript && voiceCandidate !== null ? `<div class="voice-confirm" role="group" aria-label="${t("voice.confirmTitle")}">
                <strong>${t("voice.confirmTitle")}</strong>
                <div>${t("voice.heard")}: 「${escapeAttr(voiceTranscript)}」 → <span class="voice-candidate">${voiceCandidate}kg</span></div>
                <div class="row" style="margin-top:8px;">
                  <button type="button" class="btn save-btn-main" data-action="voice-confirm">${t("voice.confirm")}</button>
                  <button type="button" class="btn secondary" data-action="voice-fix">${t("voice.fix")}</button>
                </div></div>` : (voiceTranscript && !voiceActive && !voiceChoices.length ? `<p class="helper">${t("voice.noCandidate")}</p>` : "")}
            </div>

            <div class="photo-box ${activeEntryMode === "photo" ? "" : "hidden"}">
              <h2>${t("entry.photo")}</h2>
              ${cmd("manual","手入力に戻る","Back to manual")}
              ${isNativePlatform?`<p class="helper">${lang("撮影にはカメラ、写真選択にはライブラリの選択画面を使います。","Capture uses the camera. Choose from the library to select a photo.")}</p>`:""}
              <p class="helper">${lang("反射を避け、体重計の数字にピントを合わせてください。","Avoid reflections and focus on the digits on the scale.")}</p>
              <p>${supportsTextDetection ? t("entry.photoHint") : t("photo.manualHint")}</p>
              <div class="row" style="margin-top: 12px;">
                ${isNativePlatform
                  ? `<button type="button" class="btn secondary" data-action="pick-native-photo">${t("camera.photo")}</button>
                    <button type="button" class="btn secondary" data-action="take-photo">${t("camera.picture")}</button>`
                  : `<label class="btn secondary" for="photoInput">${t("entry.photoSelect")}</label>
                <input id="photoInput" type="file" accept="image/*" capture="environment" class="hidden" />`}
              </div>
              ${imagePreviewUrl ? `
                <button type="button" class="chip" data-action="detach-photo">${lang("写真を外して手入力","Remove photo and enter manually")}</button>
                <div style="position:relative">
                  <img id="ocrImage" draggable="false" style="width:100%;display:block;touch-action:none" src="${escapeAttr(imagePreviewUrl)}" alt="${t("entry.photoPreview")}">
                  <span id="ocrBox" ${ocrHighlight?`style="${boxStyle(ocrHighlight)}"`:"hidden"}></span>
                </div>
                <p class="helper">${lang("数字の周りをドラッグして切り抜き、再認識できます。","Drag around digits to crop and recognize again.")}</p>
                ${oldImage?`<details><summary>${lang("処理前と比較","Compare original")}</summary><img style="width:100%" alt="${lang("処理前","Before")}" src="${escapeAttr(oldImage)}"><button type="button" id="restoreImage7" class="chip">${lang("処理前に戻す","Restore")}</button></details>`:""}
                ${recentRect?`<label>${lang("切り抜き枠の名前","Crop preset name")}<input id="cropName" maxlength="24"></label><button class="chip" type="button" id="saveArea7">${lang("枠だけ記憶","Keep rectangle only")}</button>`:""}
                ${(state.settings.areas||[]).map((a,i)=>`<button class="chip" type="button" data-area7="${i}">${escapeAttr(a.name)}</button>`).join("")}
                <button type="button" class="chip" id="rotate7">↻ 90°</button>
                <button type="button" class="chip" data-action="zoom-photo">${lang("拡大","Zoom")}</button>
                ${!supportsTextDetection && !detectedWeights.length ? `<p class="helper" style="margin-top: 8px; text-align: center;">${t("photo.manualHint")}</p>` : ""}
              ` : ""}
              ${detectedWeights.length ? `<div style="margin-top: 12px;"><div class="helper">${t("entry.photoDetected")} · ${lang("前回","Last")} ${state.records.at(-1)?.wt??"—"} kg</div><div class="chip-row" style="margin-top: 8px;">${detectedWeights.map((weight) => `<button type="button" class="chip" data-pick-weight="${weight}">${formatWeight(weight)}</button>`).join("")}</div></div>` : ""}
              ${!supportsTextDetection && !imagePreviewUrl ? `<span class="helper">${t("entry.photoFallback")}</span>` : ""}
            </div>

            <div id="weightPreview"></div>
            ${existingRecord ? `<div class="duplicate-warn">
              <span>${t("entry.duplicate.warn")} ${existingRecord.wt.toFixed(1)}kg</span>
              <span class="hint-small">${t("entry.duplicate.overwrite")}</span>
            </div>` : ""}
            <button type="button" class="btn save-btn-main" data-action="save-record">${t("entry.save")} · ${state.form.pickerInt}.${state.form.pickerDec}kg</button>
            <div class="save-meta">
              <div class="helper"></div>
            </div>
            ${state.profile.heightCm || state.settings.heights?.length ? renderBMINote() : ""}

            <div class="chart-tools">
              ${state.records.length ? `<button type="button" class="chip" data-action="copy-last">${lang("前回からコピー","Copy last entry")}</button>` : ""}
              <button type="button" class="chip" data-action="clear-entry">${lang("入力をクリア","Clear form")}</button>
            </div>
            <!-- Quick Record Section -->
            <div class="quick-section">
              <h2>${t("quick.title")}</h2>
              <p class="helper">${t("quick.hint")}</p>
              <div class="quick-display" id="quickDisplay">${quickWeight.toFixed(Number.isInteger(quickWeight*10)?1:2)} kg</div>
              <div class="quick-buttons" role="group" aria-label="${t("quick.title")}">
                ${[-10,-5,-1,1,5,10].map(n=>{
                  const step=+(state.settings.step||0.1);
                  const label=(n>0?"+":"")+(n*step).toFixed(Number.isInteger(step*10)?1:2);
                  return `<button type="button" data-quick-adj="${label}" aria-label="${label} kg">${label}</button>`;
                }).join("")}
              </div>
              <div class="quick-buttons" style="margin-top:10px;">
                <button type="button" class="quick-save" data-action="quick-save">${t("quick.save")} · ${quickWeight.toFixed(Number.isInteger(quickWeight*10)?1:2)}kg</button>
              </div>
            </div>
          </div>

        </section>

        <aside class="sideHistory"><h2>${t("tab.records")}</h2>${state.records.slice(-10).reverse().map(r=>`<p>${displayDate(r.dt)} · ${formatWeight(r.wt)}</p>`).join("")}</aside>
        <!-- Goal progress on input tab -->
        ${goalProgress && !state.settings.noGoal ? `
        <div class="goal-mini">
          <div class="goal-mini-label">${t("goal.title")}: ${Number.isFinite(goalWeight) ? formatWeight(goalWeight) : ""}</div>
          <div class="progress-bar-track${state.settings.ring?" ring7":""}" style="--progress:${goalProgress.percent}%" role="progressbar" aria-label="${t("goal.title")}" aria-valuenow="${goalProgress.percent}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-bar-fill" style="width: ${goalProgress.percent}%"></div>
          </div>
          <div class="goal-mini-text">${goalProgress.delta ? lang("目標との差 ", "Difference ") + (goalProgress.delta > 0 ? "+" : "") + goalProgress.delta + "kg" : goalProgress.remaining <= 0 ? t(latestIsUnderweight() ? "goal.reached" : "goal.achieved") : `${t("goal.remaining")}: ${goalProgress.remaining.toFixed(1)}kg (${goalProgress.percent}%)`}</div>
        </div>
        ` : ""}
      </div>
      ` : ""}

      ${activeTab === "graph" ? `
      <div class="tab-page tab-graph">
        ${state.settings.logOnly?"":renderWeeklyReport()}
        ${!state.records.length ? `<section class="panel"><button type="button" class="btn save-btn-main" data-action="goto-input">${t("empty.cta")}</button> <button type="button" class="btn secondary" data-action="enter-sample">${t("empty.sampleCta")}</button></section>` : ""}
        ${chartPanel(plotted)}
        ${insights("top")}
        ${insights("menu")}
        ${state.settings.logOnly?"":reportMenu()}
        <!-- Summary Panel -->
        <section class="panel">
          <div class="summary-tabs" role="tablist" aria-label="${t("summary.title")}">
            <button type="button" class="summary-tab ${summaryPeriod === "week" ? "active" : ""}" data-summary="week" role="tab" aria-selected="${summaryPeriod === "week"}">${t("summary.week")}</button>
            <button type="button" class="summary-tab ${summaryPeriod === "month" ? "active" : ""}" data-summary="month" role="tab" aria-selected="${summaryPeriod === "month"}">${t("summary.month")}</button>
          </div>
          ${periodSummary
            ? `<div class="stat-grid">
                ${renderStat(t("summary.avg"), formatWeight(periodSummary.avg))}
                ${renderStat(t("summary.min"), formatWeight(periodSummary.min))}
                ${renderStat(t("summary.max"), formatWeight(periodSummary.max))}
                ${renderStat(t("summary.change"), signedWeight(periodSummary.change))}
              </div>
              <div class="helper" style="margin-top: 10px;">${t("summary.count")}: ${periodSummary.count}</div>`
            : `<div class="helper">${t("summary.noData")}</div>`}
          <div class="rate-box" ${state.settings.logOnly?"hidden":""}>
            <div class="label">${t("rate.title")}</div>
            ${weeklyRate
              ? `<div class="rate-value ${weeklyRate.weeklyRate < 0 ? "loss" : weeklyRate.weeklyRate > 0 ? "gain" : "neutral"}">${weeklyRate.weeklyRate > 0 ? "+" : ""}${t("rate.value").replace("{rate}", weeklyRate.weeklyRate.toFixed(2))}</div>
                <div class="helper">${t("rate.period").replace("{days}", weeklyRate.totalDays).replace("{change}", (weeklyRate.totalChange > 0 ? "+" : "") + weeklyRate.totalChange.toFixed(1))}</div>`
              : `<div class="helper">${t("rate.insufficient")}</div>`}
          </div>
          ${insights("main")}
          ${!state.settings.logOnly&&state.records.length >= 3 ? `
          <div class="analytics-toggle-section">
            <button type="button" class="btn ghost full-width-btn" data-action="toggle-analytics" aria-expanded="${showAdvancedAnalytics}">
              ${showAdvancedAnalytics ? t("analytics.showLess") : t("analytics.showMore")}
            </button>
            ${showAdvancedAnalytics ? `
            <div class="advanced-analytics">
              ${insights("detail")}
            </div>
            ` : ""}
          </div>
          ` : ""}
        </section>
      </div>
      ` : ""}

      ${activeTab === "calendar" ? `
      <div class="tab-page tab-calendar">
        <section class="panel">
          <div class="section-header">
            <div>
              <h2>${t("calendar.title")}</h2>
              <p>${t("calendar.action")}</p>
            </div>
          </div>
          ${cmd("week7view","週・月を切替","Switch week / month")}${weekFocus?weeklyCalendar():calendarTools()+renderCalendar()}
          ${!state.records.length ? `<button type="button" class="btn save-btn-main" data-action="goto-input">${t("empty.cta")}</button>` : ""}
        </section>
        ${renderMonthlyStats()}
      </div>
      ` : ""}

      ${activeTab === "settings" ? `
      <div class="tab-page tab-settings">
        <!-- Profile -->
        <section class="panel">
          <div class="section-header">
            <div><h2>${t("section.profile")}</h2></div>
            <button type="button" class="btn secondary" data-action="save-profile">${t("profile.save")}</button>
          </div>
          <div class="input-grid">
            <div class="field">
              <p class="helper">${lang("プロフィールは全項目任意です。","All profile fields are optional.")}</p>
              <label class="toggle7"><input type="checkbox" id="recalcBMI">${lang("身長変更時に過去のBMIも再計算","Recalculate past BMI when height changes")}</label>
              <label for="name">${t("profile.name")}</label>
              <input id="name" name="name" maxlength="40" value="${escapeAttr(profileDraft.name)}" />
            </div>
            <div class="field">
              <label for="gender">${t("profile.gender")}</label>
              <select id="gender" name="gender">
                ${renderOption("female", profileDraft.gender, t("gender.female"))}
                ${renderOption("male", profileDraft.gender, t("gender.male"))}
                ${renderOption("nonbinary", profileDraft.gender, t("gender.nonbinary"))}
                ${renderOption("unspecified", profileDraft.gender, t("gender.unspecified"))}
              </select>
            </div>
            <div class="field">
              <label for="heightCm">${t("profile.height")}</label>
              <input id="heightCm" name="heightCm" inputmode="decimal" value="${escapeAttr(profileDraft.heightCm)}" />
            </div>
            <div class="field">
              <label for="age">${t("profile.age")}</label>
              <input id="age" name="age" inputmode="numeric" value="${escapeAttr(profileDraft.age)}" />
            </div>
          </div>
        </section>

        <!-- Goal Weight -->
        <section class="panel" ${state.settings.logOnly?"hidden":""}>
          <div class="section-header">
            <div><h2>${t("goal.title")}</h2></div>
            <button type="button" class="btn secondary" data-action="save-goal">${t("goal.save")}</button>
          </div>
          <div class="field">
            <label for="goalWeight">${t("goal.set")}</label>
            <input id="goalWeight" name="goalWeight" inputmode="decimal" autocomplete="off" value="${escapeAttr(goalDraft)}" />
          </div>
          ${goalControls()}
          ${goalProgress ? `
          <div class="goal-detail" style="margin-top:12px;">
            <div class="progress-bar-track" role="progressbar" aria-label="${t("goal.title")}" aria-valuenow="${goalProgress.percent}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar-fill" style="width: ${goalProgress.percent}%"></div>
              ${goalMilestones ? goalMilestones.filter((m) => m.pct < 100).map((m) => `<div class="goal-milestone-marker${m.reached ? " reached" : ""}" style="left:${m.pct}%" title="${t("goal.milestone").replace("{pct}", m.pct)}"></div>`).join("") : ""}
            </div>
            <div class="progress-text">
              <span>${t("goal.progress")}</span>
              <span>${goalProgress.delta ? lang("目標との差 ", "Difference ") + (goalProgress.delta > 0 ? "+" : "") + goalProgress.delta + "kg" : goalProgress.remaining <= 0 ? t(latestIsUnderweight() ? "goal.reached" : "goal.achieved") : `${t("goal.remaining")}: ${goalProgress.remaining.toFixed(1)}kg`}</span>
            </div>
            ${goalPrediction ? `<div class="prediction-text">${t("goal.prediction")}: ${
              goalPrediction.achieved ? t(latestIsUnderweight() ? "goal.reached" : "goal.predictionAchieved")
              : goalPrediction.insufficient ? t("goal.predictionInsufficient")
              : goalPrediction.noTrend ? t("goal.predictionNoTrend")
              : `${t("goal.predictionDays").replace("{days}", goalPrediction.days)} (${goalPrediction.predictedDate})`
            }</div>` : ""}
          </div>
          ` : ""}
        </section>

        <!-- Settings -->
        <section class="panel">
          <div class="section-header">
            <div><h2>${t("section.settings")}</h2><p>v${APP_VERSION}</p></div>
            <button type="button" class="btn secondary" data-action="save-settings">${t("settings.save")}</button>
          </div>
          <div class="settings-grid">
            <div class="field">
              <label for="language">${t("settings.language")}</label>
              <select id="language" name="language">
                ${renderOption("ja", settingsDraft.language, t("lang.ja"))}
                ${renderOption("en", settingsDraft.language, t("lang.en"))}
              </select>
            </div>
            <div class="field span-2">
              <label>${t("settings.theme")}</label>
              <div class="theme-grid" role="radiogroup" aria-label="${t("settings.theme")}">
                ${THEME_LIST.map((theme) => `
                  <button type="button" class="theme-swatch ${state.settings.theme === theme.id ? "active" : ""}" data-theme-pick="${theme.id}" role="radio" aria-checked="${state.settings.theme === theme.id}" aria-label="${t("settings.theme." + theme.id)}">
                    <span class="swatch-color" style="background: ${theme.color};"></span>
                    <span class="swatch-label">${t("settings.theme." + theme.id)}</span>
                  </button>
                `).join("")}
              </div>
            </div>
            <div class="field">
              <label for="chartStyle">${t("settings.chartStyle")}</label>
              <select id="chartStyle" name="chartStyle">
                ${renderOption("detailed", settingsDraft.chartStyle, t("settings.chartStyle.detailed"))}
                ${renderOption("compact", settingsDraft.chartStyle, t("settings.chartStyle.compact"))}
              </select>
            </div>
            <div class="field">
              <label for="autoTheme">${t("settings.autoTheme")}</label>
              <select id="autoTheme" name="autoTheme">
                ${renderOption("true", String(state.settings.autoTheme), t("settings.autoTheme.on"))}
                ${renderOption("false", String(state.settings.autoTheme), t("settings.autoTheme.off"))}
              </select>
            </div>
          </div>
        </section>

        <!-- Reminder -->
        <section class="panel">
          <div class="section-header">
            <div><h2>${t("reminder.title")}</h2></div>
          </div>
          <p class="helper">${t(isNativePlatform ? "reminder.ios" : "reminder.web")}</p>
          ${isNativePlatform ? `<label class="replace-option"><input id="skipRecorded" type="checkbox" ${reminderDraft.skipRecorded ? "checked" : ""}>${lang("記録済みの日は通知しない（起動から48日分を予約）","Skip recorded days (48 days scheduled on launch)")}</label>` : ""}
          <details class="options7"><summary>${lang("曜日・週末時刻・休止","Days, weekend time and pause")}</summary>
          <p class="helper">${lang("曜日や休止を指定すると、iOSは起動から48日先まで予約します。48日を超えて休止すると、休止終了後にアプリの起動が必要です。","Custom iOS schedules cover 48 days from launch. After a longer pause, reopen the app to resume.")}</p>
  <div class="range-actions">${Array.from({length:7},(_,i)=>`<label class="toggle7"><input type="checkbox" data-weekday="${i}" ${!reminderDraft.reminderDays||reminderDraft.reminderDays.includes(i)?"checked":""}>${t("day."+i)}</label>`).join("")}</div>
          <label>${lang("土日だけ別の時刻（任意）","Saturday and Sunday override")}<input type="time" id="weekendTime" value="${escapeAttr(reminderDraft.weekendTime)}"></label>
          <label>${lang("この日まで休止","Pause through")}<input type="date" id="pauseThrough" value="${escapeAttr(reminderDraft.pauseThrough)}"></label>
          ${isNativePlatform?`<label class="toggle7"><input type="checkbox" id="soundOn" ${reminderDraft.soundOn?"checked":""}>${lang("通知音を鳴らす","Play sound")}</label>
          <label class="toggle7"><input type="checkbox" id="fixedOffset" ${Number.isFinite(reminderDraft.fixedOffset)?"checked":""}>${lang("保存時の時差で固定（オフで現地時刻）","Keep UTC offset at save time (off for local time)")}</label>
          <label>${lang("未記録時の予備通知（通常より遅い時刻）","Fallback if not recorded (later time)")}<input type="time" id="retryTime" value="${escapeAttr(reminderDraft.retryTime)}"></label>
          <p>${lang("個別予約は最大48件。起動時に更新します。","Up to 48 individual reminders. Refreshed at launch.")}</p>`:""}
          <label class="toggle7"><input type="checkbox" id="neutralReminder" ${reminderDraft.neutralReminder?"checked":""}>${lang("通知文から体重の表記を外す","Use discreet reminder text")}</label>
          </details>
          ${state.settings.reminderEnabled?`<p class="helper">${lang("次回予定","Next planned")} · ${upcoming(state.settings.reminderTime||"21:00",{...state.settings,skipRecorded:!isNativePlatform||state.settings.skipRecorded,recorded:state.records.at(-1)?.dt===todayLocal()})[0]?.at.toLocaleString()||lang("48日以内になし","None within 48 days")}</p>`:""}
          ${isNativePlatform?`<div class="range-actions">${state.settings.reminderEnabled?cmd("snooze7","今日だけ30分後に通知","Remind me in 30 minutes today"):""}<button class="chip" type="button" id="testReminder">${lang("10秒後にテスト通知","Test in 10 seconds")}</button><button class="chip" type="button" id="deviceSettings">${lang("端末設定","Device settings")}</button></div>`:""}
          <div class="reminder-grid">
            <div class="field">
              <label for="reminderEnabled">${t("reminder.enable")}</label>
              <select id="reminderEnabled" name="reminderEnabled">
                ${renderOption("true", String(reminderDraft.reminderEnabled), t("reminder.on"))}
                ${renderOption("false", String(reminderDraft.reminderEnabled), t("reminder.off"))}
              </select>
            </div>
            <div class="field">
              <label for="reminderTime">${t("reminder.time")}</label>
              <input id="reminderTime" name="reminderTime" type="time" value="${escapeAttr(reminderDraft.reminderTime || "21:00")}" />
            </div>
          </div>
          <div style="margin-top: 12px;">
            <button type="button" class="btn secondary" data-action="save-reminder">${t("reminder.save")}</button>
          </div>
        </section>

        ${deviceControls()}
        ${displayOptions()}
        <!-- Health information -->
        <section class="panel" id="healthInfo">
          <h2>${t("health.info.title")}</h2>
          <p class="info-text">${t("health.info.categories")}</p>
          ${renderBMINote()}
          <p class="info-text">${t("health.info.consult")}</p>
        </section>

        <!-- Privacy -->
        <section class="panel" id="privacyInfo">
          <h2>${t("privacy.title")}</h2>
          <p class="info-text">${t("privacy.body")}</p>
          <p class="info-text"><a href="${escapeAttr(PRIVACY_POLICY_URL)}" target="_blank" rel="noopener noreferrer">${t("privacy.policy")}</a></p>
        </section>

        <!-- Data management -->
        <section class="panel">
          ${backupInfo()}
          <details class="options7"><summary>${lang("バックアップの保護・端末内の控え","Protect exports and keep local copies")}</summary>
          <p>${lang("保護するのは次のJSONファイルだけです。忘れたパスフレーズは復元できません。端末内の控えは暗号化されません。","Only this JSON export is protected. Lost passphrases cannot be recovered. Local copies are unencrypted.")}</p>
          ${cmd("protected7","選択内容を暗号化して保存","Export selected JSON with password")}
          ${choice7("copyLimit","端末内の控えの上限","Local copy limit",["1","2","3"].map(n=>[n,n,n]))}
          ${cmd("snapshot7","全記録の控えを作る","Keep local copy of all records")}
          ${(state.transfer.copies||[]).map((item,i)=>`<p>${escapeAttr(item.exportedAt)} · ${Number(item.count)} <button type="button" class="chip" data-copy7="${i}">${lang("確認","Preview")}</button> <button type="button" class="chip" data-remove-copy="${i}">${lang("削除","Delete")}</button></p>`).join("")}
          </details>
          ${trashPanel()}
          <label for="backupMode">${lang("JSONの保存内容","JSON backup contents")}</label>
          <select id="backupMode">
            <option value="all">${lang("全記録・プロフィール・設定","Records, profile and settings")}</option>
            <option value="records">${lang("全記録のみ","Records only")}</option>
            <option value="omitName">${lang("プロフィールの名前を除く","Omit profile name")}</option>
          </select>
          <p class="helper">${lang("記録はこの端末内に保存されます。どの形式にもメモと写真のファイル名が含まれるため、共有前に内容を確認してください。","Records are stored on this device. All formats include notes and photo filenames. Check before sharing.")}</p>
          <div class="data-actions">
            <button type="button" class="btn secondary" data-action="export-data">${t("settings.export")}</button>
            <label class="btn secondary" for="importInput">${t("import.button")}</label>
            <input id="importInput" type="file" accept=".json" class="hidden" />
            <button type="button" class="btn ghost" data-action="reset-data">${t("settings.reset")}</button>
            <button type="button" class="btn ghost" data-action="reset-all">${lang("通知・設定を含めて全消去","Erase all including reminders and settings")}</button>
          </div>
        </section>
      </div>
      ` : ""}

      ${activeTab === "records" ? `
      <div class="tab-page tab-records">
        <section class="panel records-panel">
          <div class="section-header">
            <div>
              <h2>${t("section.records")}</h2>
              <p id="recordSummary" role="status"></p><div id="matchPlot"></div>
            </div>
            ${state.records.length > 5 ? `<button type="button" class="btn secondary" data-action="toggle-records">${showAllRecords ? t("records.showLess") : t("records.showAll")}</button>` : ""}
          </div>
          ${state.records.length ? `
          <div class="record-search">
            <input id="recordSearch" type="search" placeholder="${escapeAttr(t("records.search"))}" value="${escapeAttr(recordSearchQuery)}" autocomplete="off" aria-label="${t("records.search")}" />
          </div>
          ${historyFilters()}
          <div class="record-date-range" role="group" aria-label="${t("records.dateRange")}">
            <div class="date-range-fields">
              <label>${t("records.from")}<input type="date" id="dateRangeFrom" value="${recordDateFrom}"></label>
              <label>${t("records.to")}<input type="date" id="dateRangeTo" value="${recordDateTo}"></label>
            </div>
            <div class="range-actions">
              <button type="button" class="chip" data-month-filter="">${lang("今月","This month")}</button>
              <button type="button" class="chip" data-month-filter="prev">${lang("先月","Last month")}</button>
              <button type="button" class="chip" data-days="90">${lang("90日","90 days")}</button>
              <button type="button" class="chip" data-days="365">${lang("365日","365 days")}</button>
              <button class="chip" type="button" data-days="7">${t("velocity.week")}</button>
              <button class="chip" type="button" data-days="30">${t("velocity.month")}</button>
              <button class="chip" type="button" data-action="reset-filters">${t("records.clearRange")}</button>
            </div>
          </div>` : ""}
          ${state.records.length?historyTools():""}
          <div class="record-list"></div>
          ${state.records.some((r) => r.bmi) ? renderBMINote() : ""}
          ${renderSourceBreakdown()}
          <p class="helper" id="exportCount"></p>
          ${fileControls()}
          <div class="export-grid">
            <button type="button" class="btn secondary" data-action="export-text">${lang("テキスト","Text")}</button>
            <button type="button" class="btn secondary" data-action="export-excel">${t("export.excel")}</button>
            <button type="button" class="btn secondary" data-action="export-csv">${t("export.csv")}</button>
            <p class="helper">${lang("CSVには作成日時と写真名が含まれません。完全なバックアップには設定のJSONを使ってください。","CSV omits timestamps and photo filenames. For a full backup use JSON in Settings.")}</p>
            <button type="button" class="btn ghost" data-action="import-csv">${t("import.csv")}</button>
            <input type="file" id="csvImportInput" accept=".csv" style="display:none" />
          </div>
        </section>
      </div>
      ` : ""}

      ${statusMessage ? `<div id="feedback" class="status ${statusKind === "error" ? "warn" : ""}" role="${statusKind === "error" ? "alert" : "status"}">
        <span>${escapeAttr(statusMessage)}</span>
        ${statusKind === "error" ? `<button class="chip" data-action="dismiss" aria-label="${lang("閉じる","Dismiss")}">×</button>` : ""}
        ${lastSavedDay && lastUndoState && activeTab==="input"?cmd("saved","履歴","View"):""}
        ${lastUndoState ? `<button type="button" class="undo-btn" data-action="undo">${t("undo.button")}</button>` : ""}
      </div>` : ""}
      <!-- Bottom Tab Bar -->
      <nav class="bottom-tabs" role="tablist" aria-label="${lang("メインメニュー","Main navigation")}">
        <button type="button" class="bottom-tab ${activeTab === "input" ? "active" : ""}" data-tab="input" role="tab" aria-selected="${activeTab === "input"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>
          <span class="bottom-tab-label">${t("tab.input")}</span>
        </button>
        <button type="button" class="bottom-tab ${activeTab === "calendar" ? "active" : ""}" data-tab="calendar" role="tab" aria-selected="${activeTab === "calendar"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <span class="bottom-tab-label">${t("tab.calendar")}</span>
        </button>
        <button type="button" class="bottom-tab ${activeTab === "graph" ? "active" : ""}" data-tab="graph" role="tab" aria-selected="${activeTab === "graph"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/></svg>
          <span class="bottom-tab-label">${t("tab.graph")}</span>
        </button>
        <button type="button" class="bottom-tab ${activeTab === "records" ? "active" : ""}" data-tab="records" role="tab" aria-selected="${activeTab === "records"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/></svg>
          <span class="bottom-tab-label">${t("tab.records")}</span>
        </button>
        <button type="button" class="bottom-tab ${activeTab === "settings" ? "active" : ""}" data-tab="settings" role="tab" aria-selected="${activeTab === "settings"}">
          <svg class="bottom-tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
          <span class="bottom-tab-label">${t("tab.settings")}</span>
        </button>
      </nav>
    </main>
    ${rainbowVisible ? `
    <div class="rainbow-overlay" id="rainbowOverlay" role="alert" aria-live="assertive">
      <div class="confetti-container" id="confettiContainer"></div>
      <div class="rainbow-card">
        <div class="rainbow-emoji" aria-hidden="true">🌈✨</div>
        <div class="rainbow-text">${t("rainbow.congrats")}</div>
        <div class="rainbow-detail">${escapeAttr(rainbowDetail)}</div>
      </div>
    </div>
    ` : ""}
  `;

  if (blocked || conflict) {
    const notice = document.createElement("aside");
    notice.className = "panel";
    notice.setAttribute("role", "alert");
    notice.innerHTML = `<p>${partialRollback ? lang("保存の巻き戻しが一部失敗しました。再読み込み前に元データを退避してください。","Rollback incomplete. Export the original data before reloading.") : conflict ? lang("別画面で更新されました。再読み込みしてください。","Changed elsewhere. Reload before saving.")
      : lang("破損・重複が " + blocked + " 件あります。元データを保護するため読み取り専用です。","Invalid or duplicate entries: " + blocked + ". Read-only to preserve your data.")}</p>
      <button class="btn secondary">${t("error.reload")}</button> <button class="btn secondary">${lang("元データを退避","Export original data")}</button>`;
    notice.firstElementChild.nextElementSibling.onclick = () => location.reload();
    notice.lastElementChild.onclick = exportForRecovery;
    if (!conflict) notice.lastElementChild.textContent = lang("元データを退避して修復","Export original and repair");
    app.prepend(notice);
  }
  bindEvents();
  bindOptions();
  watchSpeech();
  bindHistory();
  bindInsights();
  bindDevice();
  bindReports();bindExtras();bindHealth();bindCustom();
  app.querySelectorAll("[data-forget]").forEach(el=>el.onclick=()=>{
    if(updateTransfer({log:state.transfer.log.filter((_,i)=>i!==+el.dataset.forget)})) render();
    else setStatus(t("status.storageError"),"error");
  });
  drawChart(plotted);

  if (rainbowVisible) {
    spawnConfetti();
    // Vibrate on supported devices for haptic feedback
    if (!state.settings.silent && navigator.vibrate) navigator.vibrate([100, 50, 100]);
    setTimeout(() => {
      const overlay = document.getElementById("rainbowOverlay");
      if (overlay) {
        overlay.classList.add("fade-out");
        setTimeout(() => {
          rainbowVisible = false;
          overlay.remove();
        }, 600);
      }
    }, 3500);
  }
  } catch (e) {
    console.error("[WeightRainbow] Render error:", e);
    app.innerHTML = `<div style="padding:40px 20px;text-align:center;font-family:system-ui;">
      <h2 style="color:#dc2626;">${t("error.render")}</h2>
      <p style="color:#666;margin:12px 0;">${escHtml(e.message)}</p>
      <p style="color:#999;font-size:0.8rem;">${e.stack ? e.stack.split('\n').slice(0, 3).map(l => escHtml(l)).join('<br>') : ''}</p>
      <button onclick="location.reload()" style="margin-top:16px;padding:8px 24px;border-radius:8px;border:none;background:#ff5f6d;color:#fff;font-size:1rem;">${t("error.reload")}</button>
    </div>`;
  }
}


function signedUnit(value) {
  return (value > 0 ? "+" : "") + formatWeight(value);
}

// Compact weekly-report summary on the default input tab, so the app's
// signature view is visible before switching tabs. No records -> render
// nothing and let the existing empty-state sample CTA stand alone.
function renderWeeklySummaryCard() {
  const report = calcWeeklyReport(state.records);
  if (!report || report.avg === null || state.settings.logOnly) return "";
  const diff = report.diff === null
    ? t("weekly.noPrev")
    : signedUnit(report.diff);
  return `<button type="button" class="weekly-mini" data-action="goto-weekly">
    <span class="weekly-mini-title">🌈 ${t("weekly.title")}（${report.startDate} – ${report.endDate}）</span>
    <span>${t("weekly.avg")} <strong>${formatWeight(report.avg)}</strong></span>
    <span>${t("weekly.prevDiff")} <strong>${diff}</strong></span>
    <span class="weekly-mini-open">${t("weekly.open")} ›</span>
  </button>`;
}

function renderWeeklyReport() {
  const report = calcWeeklyReport(state.records);
  if (!report) {
    return `<section class="panel weekly-report"><div class="section-header"><div>
      <h2>🌈 ${t("weekly.title")}</h2><p>${t("weekly.subtitle")}</p></div></div>
      <p class="helper">${t("weekly.empty")}</p></section>`;
  }
  const signed = (v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
  const ribbon = report.days.map((d, i) => {
    const dow = t("day." + new Date(d.dt + "T00:00:00").getDay());
    if (d.wt === null) return `<div class="ribbon-day missing"><span class="ribbon-dow">${dow}</span><span class="ribbon-bar" style="background:transparent;border:1px dashed var(--border,#ccc)"></span><span class="ribbon-val">—</span><span class="ribbon-dev">${t("weekly.missing")}</span></div>`;
    const h = 14 + Math.min(34, Math.abs(d.deviation) * 22);
    return `<div class="ribbon-day"><span class="ribbon-dow">${dow}</span><span class="ribbon-bar" style="background:${RIBBON_COLORS[i]};height:${h}px"></span><span class="ribbon-val">${formatWeight(d.wt)}</span><span class="ribbon-dev">${t("weekly.deviation")} ${signedUnit(d.deviation)}</span></div>`;
  }).join("");
  const insights = [
    report.weekdayInsight ? t("weekly.weekday").replace("{day}", t("day." + report.weekdayInsight.dow)).replace("{dev}", signed(report.weekdayInsight.deviation)) : "",
    report.tagInsight ? t("weekly.tag").replace("{tag}", () => escapeAttr(report.tagInsight.tag.replace(/^#/, ""))).replace("{change}", signed(report.tagInsight.avgChange)) : "",
    report.streak >= 2 ? t("weekly.streak").replace("{days}", report.streak) : "",
  ].filter(Boolean);
  return `<section class="panel weekly-report" aria-label="${t("weekly.title")}">
    <div class="section-header"><div><h2>🌈 ${t("weekly.title")}</h2><p>${t("weekly.subtitle")}（${report.startDate} – ${report.endDate}）</p></div></div>
    <div class="weekly-headline"><div><div class="label">${t("weekly.avg")}</div><div class="weekly-avg">${report.avg !== null ? formatWeight(report.avg) : "--"}</div></div>
    <div><div class="label">${t("weekly.prevDiff")}</div><div class="weekly-diff">${report.diff !== null ? signedUnit(report.diff) : t("weekly.noPrev")}</div></div></div>
    <div class="ribbon-row">${ribbon}</div>
    ${report.remainingDays > 0 ? `<p class="helper">${t("weekly.progress").replace("{days}", report.remainingDays).replace("{count}", report.count)}</p>` : ""}
    ${insights.length ? `<ul class="weekly-insights">${insights.map((x) => `<li>${x}</li>`).join("")}</ul>` : ""}
  </section>`;
}

function renderMonthlyStats() {
  const monthlyStats = calcMonthlyStats(state.records);
  if (!monthlyStats.length) return "";
  const visible = showMonthlyStats ? monthlyStats : monthlyStats.slice(0, 3);
  return `
    <section class="panel">
      <div class="section-header">
        <div>
          <h2>${t("monthly.title")}</h2>
          <p>${t("monthly.hint")}</p>
        </div>
      </div>
      <div class="monthly-stats-list">
        ${visible.map((m) => {
          const changeCls = m.change < 0 ? "loss" : m.change > 0 ? "gain" : "neutral";
          return `
            <div class="monthly-stats-row">
              <div class="monthly-label">${new Date(m.month + "-01").toLocaleDateString(state.settings.language === "ja" ? "ja-JP" : "en-US", { year: "numeric", month: "short" })}</div>
              <div class="monthly-values">
                <span title="${t("summary.avg")}">${t("summary.avg")}: ${m.avg.toFixed(1)}kg</span>
                <span title="${t("summary.min")}">↓${m.min.toFixed(1)}</span>
                <span title="${t("summary.max")}">↑${m.max.toFixed(1)}</span>
                <span class="monthly-change ${changeCls}">${m.change > 0 ? "+" : ""}${m.change.toFixed(1)}kg</span>
                <span class="helper">${t("monthly.records").replace("{count}", m.count)}</span>
              </div>
            </div>`;
        }).join("")}
      </div>
      ${monthlyStats.length > 3 ? `
        <button type="button" class="btn secondary full-width-btn" data-action="toggle-monthly">
          ${showMonthlyStats ? t("records.showLess") : t("monthly.showAll").replace("{count}", monthlyStats.length)}
        </button>` : ""}
    </section>`;
}

function renderCalendar() {
  const data = buildCalendarMonth(state.records, calendarYear, calendarMonth);
  if (!data) return `<div class="helper">${t("chart.empty")}</div>`;
  const dayNames = ["calendar.sun", "calendar.mon", "calendar.tue", "calendar.wed", "calendar.thu", "calendar.fri", "calendar.sat"];
  const now = new Date();
  const isCurrentMonthView = calendarYear === now.getFullYear() && calendarMonth === now.getMonth();
  let html = `<div class="calendar-nav">
    <button type="button" data-action="cal-prev" aria-label="${lang("前の月","Previous month")}">${t("calendar.prev")}</button>
    <span class="calendar-label">${new Date(calendarYear, calendarMonth).toLocaleDateString(state.settings.language === "ja" ? "ja-JP" : "en-US", { year: "numeric", month: "long" })}</span>
    <button type="button" ${isCurrentMonthView?"disabled":""} data-action="cal-next" aria-label="${lang("次の月","Next month")}">${t("calendar.next")}</button>
    ${!isCurrentMonthView ? `<button type="button" class="btn ghost" data-action="cal-today" style="margin-left:4px;font-size:0.72rem;">${t("diff.today")}</button>` : ""}
  </div>`;
  const ym = data.label;
  const missing = data.days.filter(d=>d.wt === null && d.dt <= todayLocal() && d.dt >= state.records[0]?.dt);
  html += `<div class="chart-tools">
    <input id="jumpMonth" type="month" max="${todayLocal().slice(0,7)}" value="${ym}" aria-label="${lang("年月を指定","Jump to month")}">
    ${state.records.length ? `<button type="button" class="chip" data-action="oldest">${lang("最初の月","First month")}</button>` : ""}
    <button type="button" class="chip" data-action="month-records">${lang("月の履歴","Month history")}</button>
  </div>
  ${missing.length ? `<details><summary>${lang("未記録日","Missing days")} · ${missing.length}</summary>
    <div class="chart-tools">${missing.map(d=>`<button class="chip" data-missing="${d.dt}">${d.dt}</button>`).join("")}</div></details>` : ""}`;
  const byDate=new Map(state.records.map(r=>[r.dt,r]));
  const monthRows=state.records.filter(r=>r.dt.startsWith(ym));
  if(monthRows.length>1) html+=`<p class="helper">${monthRows[0].dt} → ${monthRows.at(-1).dt} · ${signedWeight(monthRows.at(-1).wt-monthRows[0].wt)}</p>`;
  html+=`<details class="options7"><summary>${lang("月を選ぶ・表示設定","Months and display")}</summary>
    <select id="monthList" aria-label="${lang("記録のある月","Months with entries")}"><option value="">${lang("記録のある月","Months with entries")}</option>
    ${[...new Set(state.records.map(r=>r.dt.slice(0,7)))].reverse().map(k=>renderOption(k,ym,k)).join("")}</select>
    ${flag("mondayFirst","月曜始まり","Start Monday")}
    ${flag("calendarFat","体脂肪率を併記","Show body fat")}
    ${flag("presence","増減色を使わない","Color by entry only")}
    <p>✎ ${lang("メモあり","Note")} · ★ ${lang("最初の記録","First record")}</p></details>`;
  if(state.settings.mondayFirst)dayNames.push(dayNames.shift());
  html += `<div class="calendar-grid">`;
  for (const key of dayNames) {
    html += `<div class="calendar-header">${t(key)}</div>`;
  }
  for (let i = 0; i < (state.settings.mondayFirst?(data.startDow+6)%7:data.startDow); i++) {
    html += `<div class="calendar-cell empty"></div>`;
  }
  const todayDate = new Date();
  const isCurrentMonth = calendarYear === todayDate.getFullYear() && calendarMonth === todayDate.getMonth();
  const todayDay = todayDate.getDate();
  const changeMap = calcCalendarChangeMap(state.records);
  for (const d of data.days) {
    const hasRecord = d.wt !== null;
    const isToday = isCurrentMonth && d.day === todayDay;
    const change = changeMap[d.dt];
    let bg = "";
    let changeLabel = "";
    if (hasRecord && change !== undefined) {
      if (change < 0) {
        const alpha = Math.min(32, Math.round(Math.abs(change) * 30 + 15));
        bg = `background: color-mix(in srgb, var(--ok, #10b981) ${alpha}%, transparent)`;
      } else if (change > 0) {
        const alpha = Math.min(32, Math.round(change * 30 + 15));
        bg = `background: color-mix(in srgb, var(--warn, #f59e0b) ${alpha}%, transparent)`;
      } else {
        bg = `background: color-mix(in srgb, var(--accent) 20%, transparent)`;
      }
      changeLabel = ` (${change > 0 ? "+" : ""}${change.toFixed(1)})`;
    } else if (hasRecord) {
      const intensity = d.intensity !== null ? d.intensity : 0;
      bg = `background: color-mix(in srgb, var(--accent) ${Math.round(15 + intensity * 17)}%, transparent)`;
    }
    const entry=byDate.get(d.dt);
    const dayTags=entry&&state.settings.tagColors?tagsOf([entry.note,...entry.tags||[]].join(" ")):[];
    if(entry&&state.settings.presence)bg="background:color-mix(in srgb,var(--accent) 24%,transparent)";
    if(dayTags.length)bg=`background:hsl(${Array.from(dayTags[0]).reduce((h,c)=>(h*31+c.codePointAt(0))%360,0)} 65% ${document.body.dataset.theme==="midnight"?"23%":"90%"})`;
    html += `<button type="button" data-day="${d.dt}" ${isToday ? 'aria-current="date"' : ""} ${d.dt > todayLocal() ? "disabled" : ""} class="calendar-cell${hasRecord ? " has-record" : ""}${isToday ? " today" : ""}" style="${bg}" title="${hasRecord ? `${d.wt}kg${changeLabel}` : ""}"${hasRecord ? ` aria-label="${d.day} ${d.wt}kg${changeLabel}"` : ` aria-label="${d.day} · ${d.dt} ${d.dt > todayLocal() ? "" : lang("記録を追加","Add record")}"`}>
      <span class="calendar-day">${d.day}${change > 0 ? "↑" : change < 0 ? "↓" : ""}</span>
      ${hasRecord ? `<span class="calendar-wt">${d.wt}</span>` : ""}
      ${state.settings.calendarFat&&entry?.bf!=null?`<span class="calendar-wt">${entry.bf}%</span>`:""}
      ${dayTags.length?"#"+dayTags.length:""}${entry?.note?.trim()?"✎":""}${state.records[0]?.dt===d.dt?"★":""}
    </button>`;
  }
  html += `</div>`;
  html += `<div class="calendar-legend"><span class="cal-legend-item"><span class="cal-dot cal-dot-down"></span>${t("calendar.decreased")}</span><span class="cal-legend-item"><span class="cal-dot cal-dot-up"></span>${t("calendar.increased")}</span></div>`;
  html += `<div class="helper" style="margin-top:4px">${t("calendar.records").replace("{count}", data.recordCount)}</div>`;
  return html;
}

function renderStat(label, value) {
  return `<div class="stat-card"><div class="label">${label}</div><div class="value">${value}</div></div>`;
}

function renderOption(value, selectedValue, label) {
  return `<option value="${value}" ${String(value) === String(selectedValue) ? "selected" : ""}>${label}</option>`;
}

function renderTab(mode, label) {
  const isActive = activeEntryMode === mode;
  return `<button type="button" class="tab ${isActive ? "active" : ""}" data-mode="${mode}" role="tab" aria-selected="${isActive}" tabindex="${isActive ? "0" : "-1"}">${label}</button>`;
}

function renderRecord(record, prevRecord, badge) {
  const bmiText = state.settings.logOnly?record.bmi??"—":record.bmi ? `${record.bmi.toFixed(1)} / ${t(getBMIStatus(record.bmi))}` : t("chart.none");
  let diffHtml = "";
  if (prevRecord) {
    const diff = Math.round((record.wt - prevRecord.wt) * 100) / 100;
    if (diff !== 0) {
      const cls = diff < 0 ? "negative" : "positive";
      diffHtml = `<span class="record-diff ${cls}">${signedWeight(diff)}</span>`;
    }
  }
  const badgeHtml = badge ? ` <span class="record-badge record-badge-${badge.type}" title="${badge.label}">${badge.icon}</span>` : "";
  return `
    <div data-origin="${escapeAttr(record.source||"manual")}" class="record-item${badge ? ` record-${badge.type}` : ""}">
      <div class="record-row">
        <div class="tag tag-${escapeAttr(record.source || "manual")}">${escapeAttr(t(`entry.source.${record.source || "manual"}`))}${badgeHtml}</div>
        <div>
          <div class="record-weight">${formatWeight(record.wt)} ${diffHtml}</div>
          ${prevRecord && (recordSearchQuery || recordDateFrom || recordDateTo) ? `<div class="helper">${lang("比較元","Compared with")} ${prevRecord.dt} · ${prevRecord.wt}kg</div>` : ""}
          ${typeof record.editedAt === "string" ? `<div class="helper">${lang("編集済み","Edited")} ${escapeAttr(record.editedAt.slice(0,10))}</div>` : ""}
          <div class="helper">${displayDate(record.dt)} ${escapeAttr(record.measured)} ${escapeAttr(record.scale)}${record.imageName ? ` / ${escapeAttr(record.imageName)}` : ""}</div>
        </div>
        <div class="helper">${t("bmi.title")}: ${bmiText}${record.bf ? ` / ${t("bodyFat.label")}: ${Number(record.bf).toFixed(1)}%` : ""}</div>
        ${record.tags?.length?`<div class="helper">${formatNote(record.tags.join(" "))}</div>`:""}
        ${record.period?`<div class="helper">${record.period==="pm"?lang("夜","PM"):lang("朝","AM")}${record.alternate?" · "+(record.period==="pm"?lang("朝","AM"):lang("夜","PM"))+" "+Number(record.alternate.wt)+"kg":""}</div>`:""}
        ${record.note ? `<div class="helper record-note">📝 ${record.note.length>45?`<details><summary>${escapeAttr(Array.from(record.note).slice(0,36).join(""))}…</summary>${formatNote(record.note)}</details>`:formatNote(record.note)}</div>` : ""}
      </div>
      <div class="record-actions">
      <input type="checkbox" style="width:22px;height:22px" aria-label="${lang("選択","Select")} ${record.dt}" data-choose="${record.dt}" ${chosenDays.has(record.dt)?"checked":""}>
      <button type="button" class="chip" data-pair="${record.dt}">${lang("朝・夜","AM / PM")}</button>
      <button type="button" class="chip" data-details="${record.dt}">${lang("詳細","Details")}</button>
      <button type="button" class="chip" aria-pressed="${!!record.pinned}" aria-label="${lang("ピン留め","Pin")}" data-pin="${record.dt}">${record.pinned?"★":"☆"}</button>
      <button type="button" class="chip" data-edit-date="${escapeAttr(record.dt)}" aria-label="${t("records.edit")} ${escapeAttr(record.dt)}">${t("records.edit")}</button>
      <button type="button" class="record-delete" data-delete-date="${escapeAttr(record.dt)}" aria-label="${t("records.delete")} ${escapeAttr(record.dt)} ${record.wt.toFixed(1)}kg">${t("records.delete")}</button>
      </div>
    </div>
  `;
}

function renderSourceBreakdown() {
  const breakdown = calcSourceBreakdown(state.records);
  if (!breakdown) return "";
  const sourceIcons = { manual: "✏️", voice: "🎤", photo: "📷", quick: "⚡", import: "📥" };
  const entries = Object.entries(breakdown).sort((a, b) => b[1] - a[1]);
  return `
    <div class="source-breakdown">
      <div class="helper">${t("source.breakdown")} · ${lang("全期間・全記録","All dates and records")}</div>
      <div class="source-breakdown-row">
        ${entries.map(([src, count]) => {
          const icon = sourceIcons[src] || "📊";
          const pct = Math.round((count / state.records.length) * 100);
          return `<span class="source-chip"><span class="source-icon">${icon}</span> ${escapeAttr(t("entry.source." + src))} <strong>${count}</strong> (${pct}%)</span>`;
        }).join("")}
      </div>
    </div>
  `;
}

function renderWeekdayWeekend() {
  const wdwe = calcWeekdayVsWeekend(state.records);
  if (!wdwe) return "";
  const diffCls = wdwe.diff > 0 ? "positive" : wdwe.diff < 0 ? "negative" : "";
  return `
    <div class="wdwe-section">
      <div class="helper">${t("wdwe.title")}</div>
      <div class="wdwe-display">
        <div class="wdwe-col">
          <div class="wdwe-label">${t("wdwe.weekday")}</div>
          <div class="wdwe-value">${wdwe.weekdayAvg.toFixed(1)}kg</div>
          <div class="hint-small">${recordCount(wdwe.weekdayCount)}</div>
        </div>
        <div class="wdwe-vs">vs</div>
        <div class="wdwe-col">
          <div class="wdwe-label">${t("wdwe.weekend")}</div>
          <div class="wdwe-value">${wdwe.weekendAvg.toFixed(1)}kg</div>
          <div class="hint-small">${recordCount(wdwe.weekendCount)}</div>
        </div>
        <div class="wdwe-col">
          <div class="wdwe-label">${t("wdwe.diff")}</div>
          <div class="wdwe-value ${diffCls}">${wdwe.diff > 0 ? "+" : ""}${wdwe.diff.toFixed(1)}kg</div>
        </div>
      </div>
      <div class="helper hint-small" style="margin-top:4px;">${t("wdwe.heavier." + wdwe.heavier)}</div>
    </div>
  `;
}

function renderDataHealth() {
  const health = calcDataHealth(state.records);
  if (!health) return "";
  const level = health.score >= 80 ? "high" : health.score >= 50 ? "medium" : "low";
  const issueHtml = health.issues.length === 0
    ? `<div class="helper hint-small" style="color:var(--ok,#10b981);font-weight:600;">${t("health.perfect")}</div>`
    : health.issues.slice(0, 3).map((issue) => {
      if (issue.type === "gap") return `<div class="health-issue">📅 ${t("health.gap").replace("{days}", issue.days).replace("{from}", issue.from).replace("{to}", issue.to)}</div>`;
      if (issue.type === "outlier") return `<div class="health-issue">📊 ${t("health.outlier").replace("{date}", issue.date).replace("{weight}", issue.weight).replace("{expected}", issue.expected)}</div>`;
      if (issue.type === "noBMI") return `<div class="health-issue">📏 ${t("health.noBMI")}</div>`;
      return "";
    }).join("");
  return `
    <div class="health-section">
      <div class="helper">${t("health.title")}</div>
      <div class="health-display">
        <div class="health-score ${level}" role="meter" aria-valuenow="${health.score}" aria-valuemin="0" aria-valuemax="100" aria-label="${t("health.title")}">${health.score}</div>
        <div class="health-details">
          <div class="helper hint-small">${t("health.score").replace("{score}", health.score)}</div>
          ${issueHtml}
        </div>
      </div>
    </div>
  `;
}

function renderWeightRange() {
  const range = calcWeightRangePosition(state.records);
  if (!range) return "";
  const zoneCls = range.zone === "low" ? "range-low" : range.zone === "high" ? "range-high" : "range-mid";
  return `
    <div class="range-section">
      <div class="helper">${t("range.title")}</div>
      <div class="range-bar-container">
        <div class="range-bar-track" role="meter" aria-valuenow="${range.position}" aria-valuemin="0" aria-valuemax="100" aria-label="${t("range.title")}">
          <div class="range-bar-fill" style="width:${range.position}%"></div>
          <div class="range-bar-marker" style="left:${range.position}%"></div>
        </div>
        <div class="range-labels">
          <span class="hint-small">${t("range.min").replace("{weight}", range.min.toFixed(1))}</span>
          <span class="hint-small">${t("range.max").replace("{weight}", range.max.toFixed(1))}</span>
        </div>
      </div>
      <div class="helper hint-small ${zoneCls}">${t("range.position").replace("{pct}", range.position)}</div>
      <div class="helper hint-small" style="margin-top:2px;">${t("range." + range.zone)}</div>
    </div>
  `;
}

function renderTagImpact() {
  const impact = calcTagImpact(state.records);
  if (!impact) return "";
  const rows = impact.map((item) => {
    const sign = item.avgChange > 0 ? "+" : "";
    const cls = item.avgChange > 0.05 ? "tag-gain" : item.avgChange < -0.05 ? "tag-loss" : "tag-neutral";
    return `
      <div class="tag-impact-row ${cls}">
        <span class="tag-impact-tag">#${t("note.tag." + item.tag)}</span>
        <span class="tag-impact-change">${sign}${item.avgChange.toFixed(2)}kg</span>
        <span class="hint-small">${t("tagImpact.count").replace("{count}", item.count)}</span>
      </div>`;
  }).join("");
  return `
    <div class="tag-impact-section">
      <div class="helper">${t("tagImpact.title")}</div>
      <div class="helper hint-small" style="margin-bottom:6px;">${t("tagImpact.hint")}</div>
      ${rows}
    </div>
  `;
}

function renderBestPeriod() {
  const best = calcBestPeriod(state.records);
  if (!best) return "";
  const renderRow = (key, data) => {
    if (!data || data.change >= 0) return "";
    return `
      <div class="best-period-row">
        <div class="best-period-label">${t("bestPeriod." + key)} · n=${data.count}</div>
        <div class="best-period-change">${t("bestPeriod.change").replace("{change}", data.change.toFixed(1))}</div>
        <div class="hint-small">${t("bestPeriod.range").replace("{from}", data.from).replace("{to}", data.to)}</div>
        <div class="hint-small">${t("bestPeriod.weight").replace("{start}", data.startWeight.toFixed(1)).replace("{end}", data.endWeight.toFixed(1))}</div>
      </div>`;
  };
  const weekRow = renderRow("week", best[7]);
  const monthRow = renderRow("month", best[30]);
  if (!weekRow && !monthRow) return "";
  return `
    <div class="best-period-section">
      <div class="helper">${t("bestPeriod.title")}</div>
      ${weekRow}${monthRow}
    </div>
  `;
}

function renderWeeklyFrequency() {
  const freq = calcWeeklyFrequency(state.records);
  if (!freq) return "";
  const hasPerfect = freq.buckets.some((b) => b.count >= 7);
  const bars = freq.buckets.map((b) => {
    const pct = Math.round((b.count / freq.maxCount) * 100);
    return `<div class="freq-bar-col"><div class="freq-bar" style="height:${Math.max(pct, 4)}%">${b.active ? b.count : "—"}</div></div>`;
  }).join("");
  return `
    <div class="freq-section">
      <div class="helper">${t("freq.title")} · ${freq.buckets[0].startStr} – ${freq.buckets.at(-1).endStr}</div>
      <div class="freq-chart">${bars}</div>
      <div class="helper hint-small">${t("freq.avg").replace("{avg}", freq.avgPerWeek)} · ${t("freq.hint").replace("{weeks}", freq.activeWeeks)}</div>
      ${hasPerfect ? `<div class="helper hint-small" style="color:var(--ok,#10b981);font-weight:600;margin-top:2px;">${t("freq.perfect")}</div>` : ""}
    </div>
  `;
}

function renderWeightVelocity() {
  const vel = calcWeightVelocity(state.records);
  if (!vel) return "";
  const renderPeriod = (key, data) => {
    if (!data) return "";
    const status = data.dailyRate < -0.01 ? "losing" : data.dailyRate > 0.01 ? "gaining" : "stable";
    const statusCls = status === "losing" ? "vel-loss" : status === "gaining" ? "vel-gain" : "vel-stable";
    return `
      <div class="vel-period">
        <div class="vel-label">${t("velocity." + key)}</div>
        <div class="vel-rate ${statusCls}">${t("velocity.daily").replace("{rate}", (data.dailyRate > 0 ? "+" : "") + data.dailyRate.toFixed(2))}</div>
        <div class="hint-small">${t("velocity.projection").replace("{amount}", (data.monthlyProjection > 0 ? "+" : "") + data.monthlyProjection.toFixed(1))}</div>
        <div class="hint-small vel-status">${t("velocity." + status)}</div>
      </div>`;
  };
  return `
    <div class="vel-section">
      <div class="helper">${t("velocity.title")}</div>
      <div class="vel-display">
        ${renderPeriod("week", vel.week)}
        ${renderPeriod("month", vel.month)}
      </div>
    </div>
  `;
}

function renderWeightVariance() {
  const v = calcWeightVariance(state.records);
  if (!v) return "";
  const levelColor = v.level === "veryLow" || v.level === "low" ? "var(--ok, #10b981)" : v.level === "moderate" ? "var(--warn, #f59e0b)" : "var(--error, #ef4444)";
  return `
    <div class="variance-section">
      <div class="helper">${t("variance.title")}</div>
      <div class="variance-badge" style="color:${levelColor};font-weight:700;">${t("variance." + v.level)}</div>
      <div class="variance-stats">
        <span>${t("variance.cv").replace("{cv}", v.cv)}</span>
        <span>${t("variance.swing").replace("{swing}", v.maxSwing)}</span>
        <span>${t("variance.daily").replace("{avg}", v.avgDailySwing)}</span>
      </div>
      <div class="helper hint-small">${t("variance.hint").replace("{count}", v.count)}</div>
    </div>
  `;
}

function renderWeightPlateau() {
  const p = calcWeightPlateau(state.records);
  if (!p) return "";
  const statusColor = p.isPlateau ? "var(--warn, #f59e0b)" : "var(--ok, #10b981)";
  const statusIcon = p.isPlateau ? "⏸" : "📈";
  return `
    <div class="plateau-section">
      <div class="helper">${t("plateau.title")} · ${state.records.at(-14).dt} – ${state.records.at(-1).dt}</div>
      <div class="plateau-status" style="color:${statusColor};font-weight:700;">
        ${statusIcon} ${p.isPlateau ? t("plateau.detected") : t("plateau.notDetected")}
      </div>
      <div class="plateau-stats">
        <span>${t("plateau.days").replace("{days}", p.days)}</span>
        <span>${t("plateau.range").replace("{range}", p.range)}</span>
        <span>${t("plateau.change").replace("{change}", p.recentChange)}</span>
      </div>
      ${p.previousRate !== null ? `<div class="plateau-prev">${t("plateau.prevRate").replace("{rate}", p.previousRate)}</div>` : ""}
      <div class="helper hint-small">${t("plateau.hint")}</div>
    </div>
  `;
}

function renderRecordGaps() {
  const g = calcRecordGaps(state.records);
  if (!g) return "";
  const gapsList = g.gaps.length
    ? g.gaps.map((gap) => `<div class="gaps-item">${t("gaps.period").replace("{from}", gap.from).replace("{to}", gap.to).replace("{days}", gap.days)}</div>`).join("")
    : `<div class="gaps-perfect">${t("gaps.perfect")}</div>`;
  return `
    <div class="gaps-section">
      <div class="helper">${t("gaps.title")}</div>
      <div class="gaps-summary">
        <span>${t("gaps.coverage").replace("{pct}", g.coverage)}</span>
        <span>${t("gaps.longest").replace("{days}", g.longestGap)}</span>
        <span>${t("gaps.total").replace("{count}", g.totalGaps)}</span>
      </div>
      <div class="gaps-list">${gapsList}</div>
      <div class="helper hint-small">${t("gaps.hint")}</div>
    </div>
  `;
}

function renderMomentumScore() {
  if(state.settings.goalMode==="maintain"||state.settings.quiet)return "";
  if (latestIsUnderweight()) return "";
  const m = calcMomentumScore(state.records, state.settings.goalWeight);
  if (!m) return "";
  const color = m.level === "great" ? "var(--ok, #10b981)" : m.level === "good" ? "var(--accent)" : m.level === "fair" ? "var(--warn, #f59e0b)" : "var(--error, #ef4444)";
  const pct = m.score;
  return `
    <div class="momentum-section">
      <div class="helper">${t("momentum.title")}</div><details><summary>${lang("点数の内訳","Score details")}</summary>
      <p>${lang("基準50点。直近7件の変化、7日間の記録頻度、直近5件のばらつき、目標との差を合計します。","Base 50. Change over 7 readings, frequency over 7 days, variation over 5 readings and goal distance.")}</p>
      ${m.factors.map(k=>({trendGood:"+20",trendOk:"+10",trendBad:"−15",consistencyHigh:"+15",consistencyMed:"+5",consistencyLow:"−10",stable:"+10",volatile:"−10",nearGoal:"+5"})[k]).join(" · ")}</details>
      <div class="momentum-bar-track">
        <div class="momentum-bar-fill" style="width:${pct}%;background:${color};"></div>
      </div>
      <div class="momentum-info">
        <span class="momentum-score" style="color:${color};font-weight:700;">${t("momentum.score").replace("{score}", m.score)}</span>
        <span class="momentum-label" style="color:${color};">${t("momentum." + m.level)}</span>
      </div>
      <div class="helper hint-small">${t("momentum.hint")}</div>
    </div>
  `;
}

function renderNextMilestones() {
  if (!state.settings.goalWeight || state.settings.goalWeight >= state.records.at(-1)?.wt) return "";
  if (latestIsUnderweight()) return "";
  const ms = calcNextMilestones(state.records, state.profile.heightCm);
  if (!ms) return "";
  const items = ms.map((m) => {
    const key = `milestone.next.${m.type}`;
    let text = t(key).replace("{target}", m.target).replace("{remaining}", m.remaining);
    if (m.bmiValue) text = text.replace("{bmi}", m.bmiValue);
    return `<div class="next-milestone-item">🎯 ${text}</div>`;
  }).join("");
  return `
    <div class="next-milestone-section">
      <div class="helper">${t("milestone.next.title")}</div>
      ${items}
      <div class="helper hint-small">${t("milestone.next.hint")}</div>
    </div>
  `;
}

function renderSeasonality() {
  const s = calcSeasonality(state.records);
  if (!s) return "";
  const bars = s.monthAvgs.map((avg, i) => {
    if (avg === null) return `<div class="season-bar-wrap"><div class="season-bar-label">${t("season.month." + (i + 1))}</div><div class="season-bar" style="height:0"></div></div>`;
    const diff = avg - s.overallAvg;
    const pct = Math.min(100, Math.max(5, 50 + diff * 10));
    const color = i === s.lightestMonth ? "var(--ok, #10b981)" : i === s.heaviestMonth ? "var(--warn, #f59e0b)" : "var(--accent)";
    return `<div class="season-bar-wrap"><div class="season-bar" style="height:${pct}%;background:${color};" title="${avg}kg"></div><div class="season-bar-label">${t("season.month." + (i + 1))}</div></div>`;
  }).join("");
  return `
    <div class="season-section">
      <div class="helper">${t("season.title")}</div>
      <div class="season-chart">${bars}</div>
      <div class="season-info">
        <div>${t("season.lightest").replace("{month}", s.lightestMonth + 1).replace("{avg}", s.monthAvgs[s.lightestMonth])}</div>
        <div>${t("season.heaviest").replace("{month}", s.heaviestMonth + 1).replace("{avg}", s.monthAvgs[s.heaviestMonth])}</div>
        <div>${t("season.range").replace("{range}", s.seasonalRange)}</div>
      </div>
      <div class="helper hint-small">${t("season.hint")}</div>
    </div>
  `;
}

function renderWeightDistribution() {
  const d = calcWeightDistribution(state.records);
  if (!d) return "";
  const bars = d.buckets.map((b, i) => {
    const pct = d.maxCount > 0 ? Math.round((b.count / d.maxCount) * 100) : 0;
    const isCurrent = i === d.latestBucket;
    const isMode = i === d.modeBucket;
    const color = isCurrent ? "var(--accent)" : isMode ? "var(--ok, #10b981)" : "color-mix(in srgb, var(--accent) 40%, transparent)";
    return `<div class="dist-bar-wrap">
      ${isCurrent ? `<div class="dist-current-marker">${t("dist.current")}</div>` : ""}
      <div class="dist-bar" style="height:${Math.max(2, pct)}%;background:${color};" title="${b.start}-${b.end}kg: ${b.count}"></div>
      <div class="dist-bar-label">${b.start}</div>
    </div>`;
  }).join("");
  return `
    <div class="dist-section">
      <div class="helper">${t("dist.title")}</div>
      <div class="dist-chart">${bars}</div>
      <div class="dist-info">${t("dist.mode").replace("{range}", d.modeRange).replace("{count}", d.buckets[d.modeBucket].count)}</div>
      <div class="helper hint-small">${t("dist.hint")}</div>
    </div>
  `;
}

function renderDayOfWeekChange() {
  const d = calcDayOfWeekChange(state.records);
  if (!d) return "";
  const dayKeys = [0, 1, 2, 3, 4, 5, 6];
  const maxAbs = Math.max(...d.avgs.filter((a) => a !== null).map((a) => Math.abs(a)), 0.1);
  const bars = dayKeys.map((i) => {
    const avg = d.avgs[i];
    if (avg === null) return `<div class="dow-change-col"><div class="dow-change-label">${t("day." + i)}</div></div>`;
    const pct = Math.round((Math.abs(avg) / maxAbs) * 50);
    const isGain = avg > 0.01;
    const isLoss = avg < -0.01;
    const color = isLoss ? "var(--ok, #10b981)" : isGain ? "var(--warn, #f59e0b)" : "var(--text)";
    const isBest = i === d.bestDay;
    const isWorst = i === d.worstDay;
    return `<div class="dow-change-col ${isBest ? "best" : ""} ${isWorst ? "worst" : ""}">
      <div class="dow-change-val" style="color:${color};">${avg > 0 ? "+" : ""}${avg}</div>
      <div class="dow-change-bar-track"><div class="dow-change-bar" style="height:${pct}%;background:${color};"></div></div>
      <div class="dow-change-label">${t("day." + i)}</div>
    </div>`;
  }).join("");
  return `
    <div class="dow-change-section">
      <div class="helper">${t("dowChange.title")}</div>
      <div class="dow-change-chart">${bars}</div>
      <div class="dow-change-info">
        ${d.bestDay !== null ? `<div>${t("dowChange.best").replace("{day}", t("day." + d.bestDay)).replace("{avg}", d.avgs[d.bestDay])}</div>` : ""}
        ${d.worstDay !== null ? `<div>${t("dowChange.worst").replace("{day}", t("day." + d.worstDay)).replace("{avg}", d.avgs[d.worstDay])}</div>` : ""}
      </div>
      <div class="helper hint-small">${t("dowChange.hint")}</div>
    </div>
  `;
}

function renderPersonalRecords() {
  const pr = calcPersonalRecords(state.records);
  if (!pr) return "";
  const items = [];
  items.push(`<div class="pr-item">🏆 ${t("pr.allTimeLow").replace("{weight}", pr.allTimeLow).replace("{date}", pr.allTimeLowDate)}</div>`);
  if (pr.biggestDrop > 0) {
    items.push(`<div class="pr-item">⬇️ ${t("pr.biggestDrop").replace("{drop}", pr.biggestDrop).replace("{date}", pr.biggestDropDate)}</div>`);
  }
  if (pr.best7DayChange !== null) {
    items.push(`<div class="pr-item">📅 ${t("pr.best7").replace("{change}", pr.best7DayChange).replace("{from}", pr.best7DayFrom)}</div>`);
  }
  items.push(`<div class="pr-item">📊 ${t("pr.totalChange").replace("{change}", pr.totalChange > 0 ? "+" + pr.totalChange : pr.totalChange)}</div>`);
  items.push(`<div class="pr-item">📝 ${t("pr.totalRecords").replace("{count}", pr.totalRecords)}</div>`);
  return `
    <div class="pr-section">
      <div class="helper">${t("pr.title")}</div>
      ${items.join("")}
      <div class="helper hint-small">${t("pr.hint")}</div>
    </div>
  `;
}

function renderWeightRegression() {
  const reg = calcWeightRegression(state.records);
  if (!reg) return "";
  const dirColor = reg.direction === "losing" ? "var(--ok, #10b981)" : reg.direction === "gaining" ? "var(--warn, #f59e0b)" : "var(--text)";
  const fitColor = reg.fit === "strong" ? "var(--ok, #10b981)" : reg.fit === "moderate" ? "var(--warn, #f59e0b)" : "var(--text)";
  const r2Pct = Math.round(reg.r2 * 100);
  return `
    <div class="regression-section">
      <div class="helper">${t("regression.title")}</div>
      <div class="regression-main">
        <span class="regression-dir" style="color:${dirColor};font-weight:700;">${t("regression." + reg.direction)}</span>
        <span class="regression-rate">${t("regression.rate").replace("{rate}", reg.weeklyRate)}</span>
      </div>
      <div class="regression-r2">
        <div class="regression-r2-bar-track">
          <div class="regression-r2-bar-fill" style="width:${r2Pct}%;background:${fitColor};"></div>
        </div>
        <div class="regression-r2-info">
          <span>${t("regression.r2").replace("{r2}", reg.r2)}</span>
          <span style="color:${fitColor};">${t("regression." + reg.fit)}</span>
        </div>
      </div>
      <div class="helper hint-small">${t("regression.hint")}</div>
    </div>
  `;
}

function renderBMIHistory() {
  const bh = calcBMIHistory(state.records);
  if (!bh) return "";
  const zoneColors = { under: "#3b82f6", normal: "#10b981", over: "#f59e0b", obese: "#ef4444" };
  const zoneBar = ["under", "normal", "over", "obese"]
    .filter((z) => bh.zones[z] > 0)
    .map((z) => `<div class="bmi-hist-seg" style="width:${bh.zones[z]}%;background:${zoneColors[z]};" title="${t("bmi." + z)} ${bh.zones[z]}%"></div>`)
    .join("");
  const changeStr = bh.change > 0 ? "+" + bh.change : String(bh.change);
  return `
    <div class="bmi-hist-section">
      <div class="helper">${t("bmiHist.title")}</div>
      <div class="bmi-hist-stats">
        <span>${t("bmiHist.first").replace("{bmi}", bh.first)}</span>
        <span>${t("bmiHist.latest").replace("{bmi}", bh.latest)}</span>
        <span>${t("bmiHist.change").replace("{change}", changeStr)}</span>
      </div>
      <div class="bmi-hist-bar">${zoneBar}</div>
      <div class="bmi-hist-detail">
        <span>${t("bmiHist.range").replace("{min}", bh.min).replace("{max}", bh.max)}</span>
        <span>${t("bmiHist.avg").replace("{avg}", bh.avg)}</span>
      </div>
      ${bh.improving ? `<div class="bmi-hist-improving">${t("bmiHist.improving")}</div>` : ""}
      ${renderBMINote()}
      <div class="helper hint-small">${t("bmiHist.hint")}</div>
    </div>
  `;
}

function renderWeightHeatmap() {
  const hm = calcWeightHeatmap(state.records,heatDate?new Date(heatDate+"T12:00:00"):new Date());
  if (!hm) return "";
  const dayLabels = ["S", "M", "T", "W", "T", "F", "S"];
  const rows = dayLabels.map((label, dayIdx) => {
    const cells = hm.weeks.map((week) => {
      const day = week[dayIdx];
      if (day.isFuture) return `<div class="heatmap-cell" data-level="0"></div>`;
      const dir = day.direction || "";
      const title = day.weight != null
        ? `${day.date}: ${day.weight}kg${day.change != null ? ` (${day.change > 0 ? "+" : ""}${day.change}kg)` : ""}`
        : `${day.date}: ${t("heatmap.noData")}`;
      return `<div class="heatmap-cell ${dir}" data-level="${day.level}" title="${title}"></div>`;
    }).join("");
    return `<div class="heatmap-row"><span class="heatmap-label">${label}</span>${cells}</div>`;
  }).join("");
  return `
    <div class="heatmap-section"><label>${hm.weeks[0][0].date} – ${heatDate||todayLocal()}<input type="month" id="heat7" max="${todayLocal().slice(0,7)}" value="${(heatDate||todayLocal()).slice(0,7)}"></label>${cmd("todayHeat","今日に戻る","Today")}
      <div class="helper">${t("heatmap.title")}</div>
      <div class="heatmap-grid">${rows}</div>
      <div class="heatmap-legend">
        <span class="heatmap-legend-text">${t("heatmap.low")}</span>
        <div class="heatmap-cell" data-level="1"></div>
        <div class="heatmap-cell" data-level="2"></div>
        <div class="heatmap-cell" data-level="3"></div>
        <div class="heatmap-cell" data-level="4"></div>
        <span class="heatmap-legend-text">${t("heatmap.high")}</span>
      </div>
      <div class="heatmap-legend" style="margin-top:2px;">
        <span class="heatmap-legend-text loss-text">${t("heatmap.loss")}</span>
        <span class="heatmap-legend-text gain-text">${t("heatmap.gain")}</span>
      </div>
      <div class="helper hint-small">${t("heatmap.hint").replace("{days}", hm.daysWithData)}</div>
    </div>
  `;
}

function renderStreakRewards() {
  const sr = calcStreakRewards(state.records);
  if (!sr || sr.streak < 1) return "";
  const icons = { starter: "🌱", beginner: "🌿", steady: "🌳", committed: "💪", dedicated: "🔥", expert: "⭐", master: "👑", legend: "🏆" };
  const icon = icons[sr.level] || "🌱";
  const pct = sr.next ? Math.round((sr.streak / sr.next) * 100) : 100;
  return `
    <div class="streak-reward-section">
      <div class="helper">${t("streakReward.title")}</div>
      <div class="streak-reward-main">
        <span class="streak-reward-icon">${icon}</span>
        <div class="streak-reward-info">
          <div class="streak-reward-badge">${t("streakReward." + sr.level)}</div>
          <div class="streak-reward-days">${t("streakReward.days").replace("{streak}", sr.streak)}</div>
        </div>
      </div>
      <div class="streak-reward-progress-track">
        <div class="streak-reward-progress-fill" style="width:${pct}%"></div>
      </div>
      ${sr.next ? `<div class="streak-reward-next">${t("streakReward.next").replace("{next}", sr.next).replace("{remaining}", sr.nextRemaining)}</div>` : ""}
      <div class="helper hint-small">${t("streakReward.hint")}</div>
    </div>
  `;
}

function renderRecordingTime() {
  const timeStats = calcRecordingTimeStats(state.records);
  if (!timeStats) return "";
  const periods = ["morning", "afternoon", "evening", "night"];
  const icons = { morning: "🌅", afternoon: "☀️", evening: "🌆", night: "🌙" };
  return `
    <div class="time-stats-section">
      <div class="helper">${t("timeStats.title")}</div>
      <div class="time-stats-bar">
        ${periods.filter((p) => timeStats[p].pct > 0).map((p) => `<div class="time-stats-segment time-${p}" style="width:${timeStats[p].pct}%" title="${t("timeStats." + p)}: ${timeStats[p].count} (${timeStats[p].pct}%)"></div>`).join("")}
      </div>
      <div class="time-stats-legend">
        ${periods.map((p) => `<span class="time-stats-item">${icons[p]} ${t("timeStats." + p)} ${timeStats[p].pct}%</span>`).join("")}
      </div>
      <div class="helper hint-small" style="margin-top:4px;">${t("timeStats.most").replace("{period}", t("timeStats." + timeStats.mostCommon))}</div>
    </div>
  `;
}

function renderStability() {
  const stability = calcWeightStability(state.records);
  if (!stability) return "";
  const level = stability.score >= 70 ? "high" : stability.score >= 40 ? "medium" : "low";
  return `
    <div class="stability-section">
      <div class="helper">${t("stability.title")}</div>
      <div class="stability-display">
        <div class="stability-score-ring ${level}">
          <span class="stability-score-value">${stability.score}</span>
        </div>
        <div class="stability-details">
          <div class="stability-label ${level}">${t("stability." + level)}</div>
          <div class="helper">${t("stability.stddev")}: ${stability.stdDev.toFixed(2)}kg</div>
          <div class="helper">${t("chart.avg")}: ${stability.avg.toFixed(1)}kg (${recordCount(stability.count)})</div>
        </div>
      </div>
    </div>
  `;
}

function renderConsistencyStreak() {
  const cs = calcConsistencyStreak(state.records);
  if (!cs || cs.streak < 2) return "";
  return `
    <div class="consistency-section">
      <div class="helper">${t("consistency.title")}</div>
      <div class="consistency-display">
        <span class="consistency-badge${cs.streak >= 5 ? " great" : ""}">${cs.streak >= 5 ? "🎯" : "📊"} ${t("consistency.current").replace("{days}", cs.streak).replace("{tol}", cs.tolerance)}</span>
        ${cs.best > cs.streak ? `<span class="helper hint-small">${t("consistency.best").replace("{days}", cs.best)}</span>` : ""}
        ${cs.streak >= 5 ? `<span class="helper hint-small" style="color:var(--ok,#10b981);font-weight:600;">${t("consistency.great")}</span>` : ""}
      </div>
    </div>
  `;
}

function renderBMIDistribution() {
  const dist = calcBMIDistribution(state.records);
  if (!dist) return "";
  const zones = [
    { key: "under", color: "var(--accent-3, #3b82f6)" },
    { key: "normal", color: "var(--ok, #10b981)" },
    { key: "over", color: "var(--warn, #f59e0b)" },
    { key: "obese", color: "var(--error, #ef4444)" },
  ];
  const bars = zones
    .filter((z) => dist[z.key].pct > 0)
    .map((z) => `<div class="bmi-dist-segment" style="width:${dist[z.key].pct}%;background:${z.color}" title="${t("bmiDist." + z.key)}: ${dist[z.key].count} (${dist[z.key].pct}%)"></div>`)
    .join("");
  const legend = zones
    .map((z) => `<span class="bmi-dist-legend-item"><span class="bmi-dist-dot" style="background:${z.color}"></span>${t("bmiDist." + z.key)} ${dist[z.key].pct}%</span>`)
    .join("");
  return `
    <div class="bmi-dist-section">
      <div class="helper">${t("bmiDist.title")}</div>
      <div class="bmi-dist-bar" role="img" aria-label="${zones.map((z) => `${t("bmiDist." + z.key)}: ${dist[z.key].pct}%`).join(", ")}">${bars}</div>
      <div class="bmi-dist-legend">${legend}</div>
      <div class="helper hint-small" style="margin-top:4px;">${t("bmiDist.total").replace("{count}", dist.total)}</div>
      ${renderBMINote()}
    </div>
  `;
}

function renderWeightPercentile() {
  const pctl = calcWeightPercentile(state.records);
  if (!pctl) return "";
  const level = "neutral";
  return `
    <div class="percentile-section">
      <div class="helper">${t("percentile.title")}</div>
      <div class="percentile-display">
        <div class="percentile-ring ${level}">
          <span class="percentile-value">${pctl.percentile}%</span>
        </div>
        <div class="percentile-details">
          <div class="percentile-label">${t("percentile.value").replace("{pct}", pctl.percentile)}</div>
          <div class="helper hint-small">${t("percentile.rank").replace("{rank}", pctl.rank).replace("{total}", pctl.total)}</div>
        </div>
      </div>
    </div>
  `;
}

function renderMovingAverages() {
  const ma = calcMovingAverages(state.records);
  if (!ma) return "";
  const signalCls = ma.signal === "below" ? "negative" : ma.signal === "above" ? "positive" : "";
  return `
    <div class="ma-section">
      <div class="helper">${t("ma.title")}</div>
      <div class="ma-display">
        <div class="ma-values">
          <span class="ma-value">${t("ma.short")}: <strong>${ma.shortAvg.toFixed(1)}kg</strong></span>
          <span class="ma-value">${t("ma.long")}: <strong>${ma.longAvg.toFixed(1)}kg</strong></span>
          <span class="ma-diff ${signalCls}">${ma.diff > 0 ? "+" : ""}${ma.diff.toFixed(2)}kg</span>
        </div>
        <div class="helper hint-small">${t("ma." + ma.signal)}</div>
        ${ma.crossing ? `<div class="ma-crossing">${t("ma." + ma.crossing)}</div>` : ""}
      </div>
    </div>
  `;
}

function renderBodyFatStats() {
  const bfStats = calcBodyFatStats(state.records);
  if (!bfStats) return "";
  const changeCls = bfStats.change < 0 ? "loss" : bfStats.change > 0 ? "gain" : "neutral";
  return `
    <div class="bodyfat-stats-section">
      <div class="helper">${t("bodyFat.stats")}</div>
      <div class="stat-grid">
        ${renderStat(t("bodyFat.latest"), `${bfStats.latest.toFixed(1)}%`)}
        ${renderStat(t("bodyFat.change"), `<span class="${changeCls}">${bfStats.change > 0 ? "+" : ""}${bfStats.change.toFixed(1)}%</span>`)}
        ${renderStat(t("bodyFat.min"), `${bfStats.min.toFixed(1)}%`)}
        ${renderStat(t("bodyFat.max"), `${bfStats.max.toFixed(1)}%`)}
      </div>
      <div class="helper hint-small" style="margin-top:4px;">${t("bodyFat.count").replace("{count}", bfStats.count)}</div>
    </div>
  `;
}

function renderDayOfWeekAvg() {
  const dowData = calcDayOfWeekAvg(state.records);
  if (!dowData) return "";
  return `
    <div class="dow-avg-section">
      <div class="helper">${t("dowAvg.title")}</div>
      <div class="dow-avg-row">
        ${dowData.avgs.map((avg, i) => {
          if (avg === null) return "";
          const diff = Math.round((avg - dowData.overallAvg) * 10) / 10;
          const cls = diff < -0.1 ? "loss" : diff > 0.1 ? "gain" : "neutral";
          return `<div class="dow-avg-item" role="button" tabindex="0" data-dow7="${i}">
            <span class="dow-label">${t("day." + i)}</span>
            <span class="dow-value">${avg.toFixed(1)}</span>
            <span class="dow-diff ${cls}">${diff > 0 ? "+" : ""}${diff.toFixed(1)}</span>
          </div>`;
        }).join("")}
      </div>
    </div>
  `;
}

function shareLines() {
  const goal = state.settings.logOnly?0:Number(state.settings.goalWeight);
  const heightCm = state.profile?.heightCm || 0;
  const data = calcShareText(state.records, goal, heightCm);
  if (!data) return [];

  return [
    `${t("sht.current")}: ${data.currentWt}kg${daysBetween(state.records.at(-1).dt,todayLocal())>=7?" · "+state.records.at(-1).dt:""}`,
    `${t("sht.change")}: ${data.sign}${data.change}kg (${data.days}${t("sht.days")})`,
    data.streak > 0 ? `${t("sht.streak")}: ${data.streak}${t("sht.days")}` : "",
    data.bmi ? `BMI: ${data.bmi}` : "",
    goal && goalRows().length ? `${t("sht.goal")}: ${calcGoalProgress(goalRows(),goal).percent}%` : "",
    goal && state.settings.goalMode?({gain:lang("増量","Gain"),loss:lang("減量","Loss"),maintain:lang("維持","Maintenance")})[state.settings.goalMode]:"",
  ].filter(Boolean);
}

function renderShareProgress() {
  const lines = shareLines();
  if (!lines.length) return "";
  return `
    <div class="sht-section">
      <div class="helper">${t("sht.title")}</div>
      <label class="toggle7"><input type="checkbox" id="relative7">${lang("共有文を変化量と日数だけにする（画像は別）","Share only change and days in text (images separate)")}</label>
      <details><summary>${lang("共有項目を選択","Choose what to share")}</summary>
      ${lines.map(line=>`<label class="toggle7"><input type="checkbox" data-share-item checked value="${escapeAttr(line)}">${escapeAttr(line)}</label>`).join("")}</details>
      <div class="sht-preview" style="white-space:pre-line"></div>
      ${navigator.share?cmd("shareText","共有シートを開く","Open share sheet"):""}
      <button type="button" class="btn ghost sht-btn" data-action="copy-share">${t("sht.btn")}</button>
    </div>
  `;
}

function renderEntryCountByMonth() {
  const data = calcEntryCountByMonth(state.records);
  if (!data) return "";

  const bars = data.months.map((m) => {
    const pct = Math.round((m.count / data.maxCount) * 100);
    const label = m.yearMonth.slice(5); // MM only
    return `<div class="ecm-col">
      <div class="ecm-bar-wrap"><div class="ecm-bar" style="height:${pct}%"></div></div>
      <div class="ecm-count">${m.count}</div>
      <div class="ecm-label">${label}</div>
    </div>`;
  }).join("");

  return `
    <div class="ecm-section">
      <div class="helper">${t("ecm.title")}</div>
      <div class="ecm-chart">${bars}</div>
    </div>
  `;
}

function renderDailyFluctuation() {
  const data = calcDailyFluctuation(state.records);
  if (!data) return "";
  const barMax = data.maxFluctuation || 1;
  const bars = data.fluctuations.map((f) => {
    const pct = Math.round((f.change / barMax) * 100);
    const color = f.change <= 0.3 ? "var(--accent)" : f.change <= 0.5 ? "var(--warning, orange)" : "var(--danger, #ef4444)";
    return `<div role="button" tabindex="0" data-fluctuation="${f.dt}" aria-label="${f.dt} · ${f.change} kg" class="dfl-bar" style="min-height:5px;height:${pct}%;background:${color}" title="${f.dt}: ${f.change}kg"></div>`;
  }).join("");
  return `
    <div class="dfl-section">
      <div class="helper">${t("dfl.title")} · ${lang("統計は全期間、棒は直近14組","All-time stats · last 14 pairs shown")}</div>
      <div class="dfl-stats">
        <span>${t("dfl.avg")}: ${data.avgFluctuation}kg</span>
        <span>${t("dfl.max")}: ${data.maxFluctuation}kg</span>
        <span>${t("dfl.stable")}: ${data.stablePct}%</span>
      </div>
      <div class="dfl-chart">${bars}</div>
      <div class="helper" style="font-size:0.6rem;margin-top:4px">${t("dfl.hint")}</div>
    </div>
  `;
}

function renderGoalCountdown() {
  const goal = Number(state.settings.goalWeight);
  if (!goal||state.settings.goalMode==="maintain") return "";
  if(state.settings.goalMode==="maintain")return "";
  const data = calcGoalCountdown(goalRows(), goal);
  if (!data) return "";

  if (data.reached) {
    return `<div class="gcd-section"><div class="helper">${t("gcd.title")}</div><div class="gcd-reached">${t(latestIsUnderweight() ? "goal.reached" : "gcd.reached")}</div></div>`;
  }

  const arrow = data.direction === "lose" ? "↓" : "↑";
  let etaText;
  if (data.etaDays != null) {
    etaText = `${t("gcd.eta")}: ~${data.etaDays}${t("sht.days")}`;
  } else {
    etaText = t("gcd.notrend");
  }

  return `
    <div class="gcd-section">
      <div class="helper">${t("gcd.title")}</div>
      <div class="gcd-main">
        <span class="gcd-arrow">${arrow}</span>
        <span class="gcd-remaining">${t("gcd.remaining")} ${data.absRemaining}kg</span>
      </div>
      <div class="gcd-progress">
        <div class="gcd-bar" style="width:${data.pct}%"></div>
      </div>
      <div class="gcd-detail">
        <span>${data.latest}kg → ${data.goal}kg</span>
        <span>${etaText}</span>
      </div>
    </div>
  `;
}

function renderWeekOverWeek() {
  const data = calcWeekOverWeek(state.records);
  if (!data) return "";
  const sign = data.change > 0 ? "+" : "";
  const cls = data.direction === "down" ? "loss" : data.direction === "up" ? "gain" : "neutral";
  return `
    <div class="wow-section">
      <div class="helper">${t("wow.title")}</div>
      <div class="wow-grid">
        <div class="wow-col">
          <div class="wow-label">${data.lastMon} –</div>
          <div class="wow-val">${data.lastWeekAvg}kg</div>
          <div class="wow-count">(${data.lastWeekCount})</div>
        </div>
        <div class="wow-arrow ${cls}">${sign}${data.change}kg</div>
        <div class="wow-col">
          <div class="wow-label">${data.thisMon} –</div>
          <div class="wow-val">${data.thisWeekAvg}kg</div>
          <div class="wow-count">(${data.thisWeekCount})</div>
        </div>
      </div>
    </div>
  `;
}

function renderTrendSummary() {
  const data = calcTrendSummary(state.records);
  if (!data) return "";
  const status = data.status === "losing_fast" && latestIsUnderweight() ? "losing" : data.status;
  const icons = { losing_fast: "📉", losing: "📉", stable: "⚖️", gaining: "📈", gaining_fast: "📈", insufficient: "📊" };
  const icon = icons[status] || "";
  const msg = t(`trs.${status}`);
  const detail = data.status !== "insufficient" ? `${t("trs.in")}${data.days}${t("trs.days")}: ${data.changeKg > 0 ? "+" : ""}${data.changeKg}kg` : "";
  return `
    <div class="trs-section">
      <div class="helper">${t("trs.title")}</div>
      <div class="trs-card trs-${status}">
        <span class="trs-icon">${icon}</span>
        <div class="trs-text">
          <div class="trs-msg">${msg}</div>
          ${detail ? `<div class="trs-detail">${detail}</div>` : ""}
        </div>
      </div>
    </div>
  `;
}

function renderTrackingAnniversary() {
  const data = calcTrackingAnniversary(state.records);
  if (!data || !data.milestone) return "";
  const badge = t(`tka.m${data.milestone}`);
  const nextText = data.nextMilestoneDays != null ? `${t("tka.next")} ${data.nextMilestoneDays}${lang("日", data.nextMilestoneDays === 1 ? " day" : " days")}` : "";
  return `
    <div class="tka-section">
      <div class="helper">${t("tka.title")}</div>
      <div class="tka-card">
        <div class="tka-days">${data.totalDays}${t("tka.days")}</div>
        <div class="tka-badge">${badge}</div>
        ${nextText ? `<div class="tka-next">${nextText}</div>` : ""}
      </div>
    </div>
  `;
}

function renderWeightConfidence() {
  const data = calcWeightConfidence(state.records);
  if (!data) return "";
  const f7 = data.forecasts[0];
  return `
    <div class="wcf-section">
      <div class="helper">${t("wcf.title")}</div>
      <div class="wcf-card">
        <div class="wcf-center">${data.latest}kg</div>
        <div class="wcf-range">${t("wcf.range")}: ${f7.low}kg ~ ${f7.high}kg</div>
        <div class="wcf-sd">${t("wcf.sd")}: ±${data.stdDev}kg</div>
      </div>
      <div class="helper" style="font-size:0.6rem;margin-top:4px">${t("wcf.hint")}</div>
    </div>
  `;
}

function renderMonthlyChange() {
  const data = calcMonthlyChange(state.records);
  if (!data) return "";
  const rows = data.months.map((m) => {
    const label = m.yearMonth.slice(5);
    if (m.change === null) return `<div class="mch-row"><span class="mch-label">${label}</span><span class="mch-val mch-na">${t("mch.nodata")}</span></div>`;
    const cls = m.change < 0 ? "loss" : m.change > 0 ? "gain" : "neutral";
    const sign = m.change > 0 ? "+" : "";
    return `<div class="mch-row"><span class="mch-label">${label}</span><span class="mch-val ${cls}">${sign}${m.change}kg</span></div>`;
  }).join("");
  return `
    <div class="mch-section">
      <div class="helper">${t("mch.title")}</div>
      <div class="mch-list">${rows}</div>
    </div>
  `;
}

function renderWeightSparkline() {
  const data = calcWeightSparkline(state.records);
  if (!data) return "";
  return `
    <div class="spk-section">
      <div class="helper">${t("spk.title")}</div>
      <div class="spk-line">${data.sparkline}</div>
      <div class="spk-range">${data.min}kg — ${data.max}kg</div>
    </div>
  `;
}

function renderDataCompleteness() {
  const data = calcDataCompleteness(state.records);
  if (!data) return "";
  const color = data.grade === "A" ? "var(--accent)" : data.grade === "B" ? "var(--accent)" : data.grade === "C" ? "var(--warning, orange)" : "var(--danger, #ef4444)";
  return `
    <div class="dcp-section">
      <div class="helper">${t("dcp.title")} · ${lang("最終記録日まで","Through")} ${state.records.at(-1).dt}</div>
      <div class="dcp-card">
        <div class="dcp-grade" style="color:${color}">${data.grade}</div>
        <div class="dcp-info">
          <div class="dcp-pct">${data.pct}%</div>
          <div class="dcp-detail">${data.recordedDays}${t("dcp.of")}${data.totalDays}${t("dcp.days")}</div>
        </div>
        <div class="dcp-bar-wrap"><div class="dcp-bar" style="width:${data.pct}%;background:${color}"></div></div>
      </div>
    </div>
  `;
}

function renderPersonalBest() {
  const data = calcPersonalBest(state.records);
  if (!data) return "";
  return `
    <div class="pb-section">
      <div class="helper">${t("pb.title")}</div>
      <div class="pb-card">
        ${data.isNewLow && !latestIsUnderweight() ? `<div class="pb-new">${t("pb.newlow")}</div>` : ""}
        <div class="pb-row"><span>${t("pb.low")}</span><span class="pb-val">${data.allTimeLow}kg <span class="pb-dt">(${data.lowDt})</span></span></div>
        <div class="pb-row"><span>${t("pb.high")}</span><span class="pb-val">${data.allTimeHigh}kg</span></div>
        ${!data.isNewLow ? `<div class="pb-dist">${t("pb.from")}: +${data.distFromLow}kg</div>` : ""}
      </div>
    </div>
  `;
}

function readingLabels() {
  return {
    paired: lang("朝と夜の両方", "Both AM and PM"),
    amOnly: lang("朝のみ", "AM only"),
    pmOnly: lang("夜のみ", "PM only"),
    unassigned: lang("時間帯未指定", "Unassigned"),
  };
}

function historyFilters() {
  const f = extraFilters;
  const bounds = (key,label) => `<fieldset><legend>${label}</legend><div class="date-range-fields">
    ${["Min","Max"].map((suffix,i)=>`<label>${i ? lang("上限","Max") : lang("下限","Min")}
    <input type="number" inputmode="decimal" step="any" data-filter="${key+suffix}" value="${escapeAttr(f[key+suffix] || "")}" ${key==="b" && f.emptyFat ? "disabled":""}></label>`).join("")}
    </div></fieldset>`;
  return `<details id="advanced" ${Object.keys(f).length>1 || f.sources.length ? "open":""}>
    <summary>${lang("詳細条件と並べ替え","Filters and sorting")}</summary>
    <label>${lang("朝・夜の記録", "AM / PM readings")}
      <select data-filter="readings">
        ${renderOption("", f.readings || "", lang("すべて", "All"))}
        ${Object.entries(readingLabels()).map(([key, label]) => renderOption(key, f.readings, label)).join("")}
      </select>
    </label>
    <label>${lang("開始月から1年間","One year from")}<input type="month" id="yearFrom"></label>
    ${cmd("tagNotes","指定タグのメモだけ出力","Export tagged notes only")}
    <label>${lang("体重計","Scale")}<select data-filter="scale">${scaleOptions(f.scale,true)}</select></label>
    <label>${lang("測定時刻","Measurement hour")}<select data-filter="hour">${renderOption("",f.hour??"","—")}${Array.from({length:24},(_,i)=>String(i).padStart(2,"0")).map(h=>renderOption(h,f.hour,h+":00")).join("")}</select></label>
    ${tagOptions().map(({key,label})=>`<button type="button" class="chip" data-tag-filter="${escapeAttr(key)}">${escapeAttr(label)}</button>`).join("")}
    ${bounds("bmi","BMI")}
    <label>${lang("前回との差の絶対値（kg以上）","Minimum absolute change (kg)")}<input type="number" min="0" step="any" data-filter="delta" value="${escapeAttr(f.delta)}"></label>
    <label>${lang("曜日","Weekday")}<select data-filter="weekday">${renderOption("",f.weekday??"",lang("すべて","All"))}${Array.from({length:7},(_,i)=>renderOption(i,f.weekday??"",t("day."+i))).join("")}</select></label>
    <label>${lang("タグ（空白区切り）","Tags separated by spaces")}<input data-filter="tagQuery" value="${escapeAttr(f.tagQuery)}"></label>
    ${[["anyTag","いずれかに一致","Any tag"],["noTags","タグなし","No tags"],["pinned","ピン留めのみ","Pinned"]].map(([k,j,e])=>`<label class="toggle7"><input type="checkbox" data-filter="${k}" ${f[k]?"checked":""}>${lang(j,e)}</label>`).join("")}
    ${bounds("w",lang("体重","Weight")+" (kg)")}${bounds("b",lang("体脂肪率","Body fat")+" (%)")}
    <label class="replace-option"><input type="checkbox" data-filter="emptyFat" ${f.emptyFat?"checked":""}>${lang("体脂肪率が空欄のみ","Missing body fat only")}</label>
    <fieldset><legend>${lang("入力方法（複数可）","Sources")}</legend>
    ${["manual","quick","voice","photo","import"].map(k=>`<label class="replace-option"><input type="checkbox" data-source-choice="${k}" ${f.sources.includes(k)?"checked":""}>${t("entry.source."+k)}</label>`).join("")}</fieldset>
    <label>${lang("メモ","Notes")}<select data-filter="note">${["","yes","no"].map((k,i)=>renderOption(k,f.note||"",lang(["すべて","あり","なし"][i],["All","With notes","Without notes"][i]))).join("")}</select></label>
    <label>${lang("並べ替え","Sort")}<select data-filter="sort">${["","old","light","heavy"].map((k,i)=>renderOption(k,f.sort||"",lang(["新しい順","古い順","軽い順","重い順"][i],["Newest","Oldest","Lightest","Heaviest"][i]))).join("")}</select></label>
  </details>`;
}

function matchingRecords() {
  const matches = filterRecords(state.records, recordSearchQuery, key => String(t("entry.source." + key)));
  return refine(selectHistory(recordDateFrom || recordDateTo ? filterRecordsByDateRange(matches, recordDateFrom, recordDateTo) : matches, extraFilters),extraFilters,state.records);
}

function updateRecordList() {
  const list = app.querySelector(".record-list");
  if (!list) return;
  const filtered = matchingRecords();
  app.querySelector("#exportCount").textContent = t("export.count").replace("{count}", filtered.length);
  app.querySelectorAll('.export-grid [data-action^="export-"]').forEach(button => {
    button.disabled = !filtered.length;
  });
  const hasFilter = Boolean(recordSearchQuery.trim() || recordDateFrom || recordDateTo || extraFilters.sources.length || Object.entries(extraFilters).some(([k,v])=>k!=="sources" && v));
  const toggle = app.querySelector('[data-action="toggle-records"]');
  if (toggle) toggle.style.display = hasFilter ? "none" : "";
  const count = t(hasFilter ? "records.searchResult" : "records.total").replace("{count}", filtered.length)
    + (hasFilter ? " / " + recordCount(state.records.length) + lang("（除外 "," (excluded ") + (state.records.length-filtered.length) + ")" : "");
  const average = filtered.length ? filtered.reduce((sum, r) => sum + r.wt, 0) / filtered.length : null;
  app.querySelector("#recordSummary").textContent = (average === null ? count : count + " · " + t("chart.avg") + " " + formatWeight(average)) + extraFilters.sources.map(k=>" · "+t("entry.source."+k)).join("");
  if (extraFilters.readings) app.querySelector("#recordSummary").textContent += " · " + readingLabels()[extraFilters.readings];
  app.querySelector("#matchPlot").innerHTML=filtered.length>1&&hasFilter?miniLine(filtered,"wt",lang("検索結果","Matches")+" kg"):"";
  if(filtered.length>1 && hasFilter) app.querySelector("#recordSummary").textContent+=" · "+filtered[0].dt+" → "+filtered.at(-1).dt+" "+signedWeight(filtered.at(-1).wt-filtered[0].wt);
  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">${t(state.records.length ? "records.noMatch" : "records.empty")} ${hasFilter?lang("期間を広げるか条件を解除してください。","Widen the dates or clear filters."):""}${state.records.length ? "" : ` <button type="button" class="btn secondary" data-action="goto-input">${t("empty.cta")}</button>`}</div>`;
    list.querySelector('[data-action="goto-input"]')?.addEventListener("click", () => { activeTab = "input"; render(); });
    return;
  }
  const size = showAllRecords || hasFilter ? 50 : 5;
  pageIndex = Math.min(pageIndex, Math.floor((filtered.length - 1) / size));
  const displayed = historyPage(filtered, pageIndex, size, extraFilters.sort);
  if(extraFilters.hour||extraFilters.scale||extraFilters.tagQuery){
    const rank=new Map();
    [...filtered].sort((a,b)=>a.wt-b.wt).forEach((r,i)=>{if(!rank.has(r.wt))rank.set(r.wt,i+1);});
    app.querySelector("#matchPlot").insertAdjacentHTML("beforeend",`<details><summary>${lang("条件内で軽い順（このページ）","Ranks by weight, ascending (this page)")}</summary>${displayed.map(r=>`<p>${r.dt} · ${rank.get(r.wt)} / ${filtered.length}</p>`).join("")}</details>`);
  }
  if (indexed?.rows !== state.records) indexed = indexHistory(state.records);
  const {low, high, positions} = indexed;
  const renderRow=(record) => {
    const idx = positions.get(record) ?? -1;
    const prevRecord = idx > 0 ? state.records[idx - 1] : null;
    let badge = null;
    if (state.records.length >= 3 && low !== high && record.wt === low) badge = { type: "best", icon: "↓", label: lang("最小値","Minimum") };
    else if (state.records.length >= 3 && low !== high && record.wt === high) badge = { type: "highest", icon: "📍", label: t("records.highest") };
    return renderRecord(record, prevRecord, badge);
  };
  list.innerHTML=state.settings.weekGroups?[...groups(displayed,r=>monday(r.dt))].map(([day,items])=>`<details><summary>${day} · ${recordCount(items.length)} · ${avg(items.map(r=>r.wt))}kg</summary>${items.map(renderRow).join("")}</details>`).join(""):displayed.map(renderRow).join("");
  if (size === 50 && filtered.length > size) {
    const pages = Math.ceil(filtered.length / size);
    list.insertAdjacentHTML("beforeend", `<div class="row"><button class="btn secondary" data-page="-1" ${pageIndex ? "" : "disabled"}>${lang("前へ","Previous")}</button>
      <span>${pageIndex + 1} / ${pages}</span><button class="btn secondary" data-page="1" ${pageIndex + 1 < pages ? "" : "disabled"}>${lang("次へ","Next")}</button></div>`);
    list.querySelectorAll("[data-page]").forEach(button => button.onclick = () => {
      pageIndex += Number(button.dataset.page);
      updateRecordList();
      list.scrollIntoView({block:"start"});
    });
  }
}

function renderPickerIntOptions(selected) {
  let html = "";
  for (let i = 20; i <= 300; i++) {
    html += `<option value="${i}" ${i === selected ? "selected" : ""}>${i}</option>`;
  }
  return html;
}

function renderPickerDecOptions(selected) {
  let html = "";
  for (let i = 0; i <= 9; i++) {
    html += `<option value="${i}" ${i === selected ? "selected" : ""}>${i}</option>`;
  }
  return html;
}

function bindEvents() {
  const jump = ym => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return;
    if(ym>todayLocal().slice(0,7))return render();
    calendarYear = Number(ym.slice(0,4));
    calendarMonth = Number(ym.slice(5))-1;
    render();
  };
  const grid=app.querySelector(".calendar-grid");
  if(grid){
    let start;
    grid.ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null;};
    grid.ontouchend=e=>{
      if(!start)return;
      const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
      if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy)){
        e.preventDefault();app.querySelector(dx>0?'[data-action="cal-prev"]':'[data-action="cal-next"]').click();
      }
      start=null;
    };
    app.querySelector("#monthList").onchange=e=>jump(e.target.value);
  }
  app.querySelector("#jumpMonth")?.addEventListener("change",e=>jump(e.target.value));
  app.querySelector('[data-action="oldest"]')?.addEventListener("click",()=>jump(state.records[0].dt.slice(0,7)));
  app.querySelector('[data-action="month-records"]')?.addEventListener("click",()=>{
    const ym = app.querySelector("#jumpMonth").value;
    recordSearchQuery = "";
    extraFilters = {sources:[]};
    recordDateFrom = ym+"-01";
    recordDateTo = ym+"-"+new Date(calendarYear,calendarMonth+1,0).getDate();
    activeTab = "records";
    pageIndex = 0;
    render();
  });
  app.querySelectorAll("[data-missing]").forEach(b=>b.onclick=()=>app.querySelector(`[data-day="${b.dataset.missing}"]`)?.click());
  app.querySelectorAll("[data-offset]").forEach(b=>b.onclick=()=>{
    const dt = new Date(Date.parse(state.form.date || todayLocal()) + Number(b.dataset.offset)*86400000).toISOString().slice(0,10);
    if (!isValidISODate(dt) || dt>todayLocal()) return;
    explicitDate = dt !== todayLocal();
    state.form.date = dt;
    render();
  });
  app.querySelector('[data-action="clear-entry"]')?.addEventListener("click",()=>{
    if (!window.confirm(lang("未保存の入力をクリアしますか？","Clear the unsaved form?"))) return;
    stopCapture();
    weightSource = activeEntryMode = "manual";
    explicitDate = false;
    state.form = {...pickerValue(65),weight:"",bodyFat:"",note:"",date:todayLocal(),imageName:""};
    quickWeight = state.records.at(-1)?.wt ?? 65;
    render();
  });
  app.querySelector('[data-action="copy-last"]')?.addEventListener("click",()=>{
    const last = state.records.at(-1);
    openSheet(last.dt, [["wt",t("entry.weight"),last.wt],["bf",t("bodyFat.label"),last.bf],["note",t("entry.note"),last.note]]
      .filter(([, ,v])=>v!==null && v!==undefined && v!=="")
      .map(([k,label,v])=>`<label class="replace-option"><input type="checkbox" name="${k}" ${k==="wt"?"checked":""}>${label} · ${escapeAttr(v)}</label>`).join(""),
      lang("今日の下書きに反映","Copy to today"), fields=>{
        stopCapture();
        explicitDate = false;
        weightSource = activeEntryMode = "manual";
        state.form.date = todayLocal();
        if (fields.has("wt")) Object.assign(state.form,pickerValue(last.wt),{weight:String(last.wt)});
        if (fields.has("bf")) state.form.bodyFat = String(last.bf);
        if (fields.has("note")) state.form.note = last.note;
        render();
      });
  });
  const direct = app.querySelector("#numberWeight");
  if (direct) {
    direct.oninput = event => {
      if (event.isComposing) return;
      state.form.weight = direct.value;
      weightSource = "manual";
      voiceTranscript = "";
      const weight = validateWeight(direct.value);
      if (weight.valid) {
        Object.assign(state.form, pickerValue(weight.weight),{weight:direct.value});
        app.querySelector("#pickerInt").value = state.form.pickerInt;
        app.querySelector("#pickerDec").value = state.form.pickerDec;
      }
      refreshWeight();
    };
    direct.oncompositionend = direct.oninput;
    direct.onkeydown = event=>{ if (event.key==="Enter" && !event.isComposing) saveRecordFromPicker(); };
    refreshWeight();
  }
  app.querySelector("#skipRecorded")?.addEventListener("change", e => { reminderDraft.skipRecorded = e.target.checked; });
  app.querySelector('[data-action="reset-all"]')?.addEventListener("click", () => resetData(true));
  app.querySelector(".calendar-grid, #weekCalendar7")?.addEventListener("click", event => {
    const date = event.target.closest("[data-day]")?.dataset.day;
    if (!date || date > todayLocal()) return;
    if (state.records.some(r => r.dt === date)) return editRecord(date);
    state.form.date = date;
    explicitDate = date !== todayLocal();
    activeTab = "input";
    activeEntryMode = weightSource = "manual";
    render();
    window.scrollTo(0, 0);
  });
  app.querySelector('[data-action="dismiss"]')?.addEventListener("click", () => {
    statusMessage = "";
    document.getElementById("feedback")?.remove();
  });
  // Bottom tab navigation
  app.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!lastUndoState) statusMessage = "";
      if (activeTab === "input" && button.dataset.tab !== "input") stopCapture();
      simpleRevealed=false;activeTab = button.dataset.tab;
      render();
      window.scrollTo(0, 0);
    });
  });

  app.querySelectorAll("[data-mode]").forEach((button, index, buttons) => {
    button.addEventListener("keydown", event => {
      const keys = {ArrowLeft: (index + buttons.length - 1) % buttons.length,
        ArrowRight: (index + 1) % buttons.length, Home: 0, End: buttons.length - 1};
      if (!Object.prototype.hasOwnProperty.call(keys, event.key)) return;
      event.preventDefault();
      const next = buttons[keys[event.key]];
      next.click();
      app.querySelector(`[data-mode="${next.dataset.mode}"]`)?.focus();
    });
    button.addEventListener("click", () => {
      if (button.dataset.mode !== activeEntryMode) stopCapture();
      activeEntryMode = button.dataset.mode;
      render();
    });
  });

  app.querySelector('[data-action="enter-sample"]')?.addEventListener("click", enterSampleMode);
  app.querySelector('[data-action="exit-sample"]')?.addEventListener("click", exitSampleMode);
  app.querySelector('[data-action="goto-input"]')?.addEventListener("click", () => { activeTab = "input"; render(); });
  app.querySelector('[data-action="goto-weekly"]')?.addEventListener("click", () => { activeTab = "graph"; render(); window.scrollTo(0, 0); });
  app.querySelector('[data-action="save-profile"]')?.addEventListener("click", saveProfile);
  app.querySelector('[data-action="save-settings"]')?.addEventListener("click", saveSettings);
  app.querySelector('[data-action="save-record"]')?.addEventListener("click", saveRecordFromPicker);
  app.querySelector('[data-action="export-data"]')?.addEventListener("click", exportData);
  app.querySelector('[data-action="reset-data"]')?.addEventListener("click", resetData);
  app.querySelector('[data-action="pick-native-photo"]')?.addEventListener("click", () => pickNativePhoto(CameraSource.Photos));
  app.querySelector('[data-action="take-photo"]')?.addEventListener("click", () => pickNativePhoto(CameraSource.Camera));
  app.querySelector('[data-action="toggle-voice"]')?.addEventListener("click", toggleVoiceInput);
  app.querySelector('[data-action="voice-confirm"]')?.addEventListener("click", () => {
    if (voiceCandidate !== null) saveRecordWithWeight(voiceCandidate, "voice");
  });
  app.querySelector('[data-action="voice-fix"]')?.addEventListener("click", () => {
    const weight = voiceCandidate;
    stopVoice();
    activeEntryMode = "manual";
    voiceTranscript = "";
    voiceChoices = [];
    voiceCandidate = null;
    useWeight(weight);
    weightSource = "voice";
  });
  app.querySelector("#photoInput")?.addEventListener("change", handlePhotoSelection);
  app.querySelector("#importInput")?.addEventListener("change", event => readImport(event, false));
  app.querySelector('[data-action="quick-save"]')?.addEventListener("click", quickSaveRecord);
  app.querySelector('[data-action="toggle-records"]')?.addEventListener("click", () => {
    showAllRecords = !showAllRecords;
    pageIndex = 0;
    const toggle = app.querySelector('[data-action="toggle-records"]');
    toggle.textContent = t(showAllRecords ? "records.showLess" : "records.showAll");
    toggle.setAttribute("aria-expanded", String(showAllRecords));
    updateRecordList();
  });
  app.querySelector('[data-action="toggle-monthly"]')?.addEventListener("click", () => {
    showMonthlyStats = !showMonthlyStats;
    render();
  });
  app.querySelector('[data-action="toggle-analytics"]')?.addEventListener("click", () => {
    showAdvancedAnalytics = !showAdvancedAnalytics;
    render();
  });
  app.querySelector('[data-action="copy-share"]')?.addEventListener("click", () => {
    const txt = app.querySelector(".sht-preview").textContent;
    const fallback = () => openSheet(lang("手動でコピー","Copy manually"),
      `<textarea readonly rows="6">${escapeAttr(txt)}</textarea>`,lang("閉じる","Close"),()=>{});
    if (!navigator.clipboard?.writeText) return fallback();
    navigator.clipboard.writeText(txt).then(() => setStatus(t("sht.copied"))).catch(fallback);
  });
  app.querySelector("#recordSearch")?.addEventListener("input", (e) => {
    if (e.isComposing) return;
    recordSearchQuery = e.target.value;
    pageIndex = 0;
    updateRecordList();
  });
  app.querySelector("#recordSearch")?.addEventListener("compositionend", e => {
    recordSearchQuery = e.target.value;
    pageIndex = 0;
    updateRecordList();
  });
  app.querySelector("#advanced")?.addEventListener("input", ({target}) => {
    const key = target.dataset.filter;
    if (key) extraFilters[key] = target.type === "checkbox" ? target.checked : target.value;
    else extraFilters.sources = Array.from(app.querySelectorAll("[data-source-choice]:checked"), el=>el.dataset.sourceChoice);
    if (key === "emptyFat") app.querySelectorAll('[data-filter="bMin"],[data-filter="bMax"]').forEach(el=>el.disabled=extraFilters.emptyFat);
    pageIndex = 0;
    updateRecordList();
  });
  function applyRange(from, to) {
    pageIndex = 0;
    recordDateFrom = from;
    recordDateTo = to;
    app.querySelector("#dateRangeFrom").value = from;
    app.querySelector("#dateRangeTo").value = to;
    clearTimeout(rangeTimer);
    rangeTimer = setTimeout(updateRecordList, 140);
  }
  app.querySelector("#dateRangeFrom")?.addEventListener("change", ({target: {value}}) => {
    if (recordDateTo && value > recordDateTo && !window.confirm(lang("終了日も変更しますか？","Move the end date too?") + " " + value))
      return applyRange(recordDateFrom, recordDateTo);
    applyRange(value, recordDateTo && value > recordDateTo ? value : recordDateTo);
  });
  app.querySelector("#dateRangeTo")?.addEventListener("change", ({target: {value}}) => {
    if (value && value < recordDateFrom && !window.confirm(lang("開始日も変更しますか？","Move the start date too?") + " " + value))
      return applyRange(recordDateFrom, recordDateTo);
    applyRange(value && value < recordDateFrom ? value : recordDateFrom, value);
  });
  app.querySelectorAll("[data-days]").forEach((button) => {
    button.addEventListener("click", () => {
      const {from, to} = recentRange(todayLocal(), Number(button.dataset.days));
      applyRange(from, to);
    });
  });
  app.querySelector('[data-action="reset-filters"]')?.addEventListener("click", () => {
    recordSearchQuery = "";
    extraFilters = {sources:[]};
    recordDateFrom = recordDateTo = "";
    pageIndex = 0;
    render();
  });
  app.querySelectorAll('[data-action="export-excel"]').forEach((b) => b.addEventListener("click", exportExcel));
  app.querySelectorAll('[data-action="export-csv"]').forEach((b) => b.addEventListener("click", exportCSV));
  app.querySelectorAll('[data-action="export-text"]').forEach((b) => b.addEventListener("click", exportText));
  app.querySelector('[data-action="import-csv"]')?.addEventListener("click", () => {
    document.getElementById("csvImportInput")?.click();
  });
  document.getElementById("csvImportInput")?.addEventListener("change", event => readImport(event, true));
  app.querySelector('[data-action="save-goal"]')?.addEventListener("click", saveGoal);
  app.querySelector('[data-action="save-reminder"]')?.addEventListener("click", saveReminder);
  if (savingReminder) app.querySelectorAll('#skipRecorded,#reminderEnabled,#reminderTime,[data-action="save-reminder"]').forEach(field => field.disabled = true);
  app.querySelector('[data-action="undo"]')?.addEventListener("click", undoLastSave);
  app.querySelector('[data-action="detach-photo"]')?.addEventListener("click",()=>{
    clearPhoto();
    activeEntryMode = "manual";
    render();
  });
  app.querySelector('[data-action="zoom-photo"]')?.addEventListener("click", handlePhotoZoom);
  app.querySelector('[data-action="cal-prev"]')?.addEventListener("click", () => {
    calendarMonth--;
    if (calendarMonth < 0) { calendarMonth = 11; calendarYear--; }
    render();
  });
  app.querySelector('[data-action="cal-next"]')?.addEventListener("click", () => {
    calendarMonth++;
    if (calendarMonth > 11) { calendarMonth = 0; calendarYear++; }
    render();
  });
  app.querySelector('[data-action="cal-today"]')?.addEventListener("click", () => {
    const now = new Date();
    calendarYear = now.getFullYear();
    calendarMonth = now.getMonth();
    render();
  });

  app.querySelectorAll("[data-summary]").forEach((button) => {
    button.addEventListener("click", () => {
      summaryPeriod = button.dataset.summary;
      render();
    });
  });

  app.querySelectorAll("[data-quick-adj]").forEach((button) => {
    let timer,repeated;
    const end=()=>{clearTimeout(timer);if(repeated)button.dataset.repeat="done";};
    button.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      delete button.dataset.repeat;repeated=false;
      button.setPointerCapture(e.pointerId);
      const repeat=()=>{if(!button.isConnected)return;repeated=true;button.click();timer=setTimeout(repeat,140);};
      timer=setTimeout(repeat,450);
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=end;
    button.onkeydown=()=>delete button.dataset.repeat;
    button.addEventListener("click", () => {
      if(button.dataset.repeat==="done"){delete button.dataset.repeat;return;}
      const adj = parseFloat(button.dataset.quickAdj);
      quickWeight = Math.round((quickWeight + adj) * 100) / 100;
      quickWeight = Math.max(20, Math.min(300, quickWeight));
      weightSource="quick";
      Object.assign(state.form,pickerValue(quickWeight),{weight:String(quickWeight)});
      app.querySelector("#numberWeight").value=state.form.weight;
      app.querySelector("#pickerInt").value=state.form.pickerInt;
      app.querySelector("#pickerDec").value=state.form.pickerDec;
      const display = document.getElementById("quickDisplay");
      if (display) display.textContent = `${quickWeight.toFixed(Number.isInteger(quickWeight*10)?1:2)} kg`;
      refreshWeight();
    });
  });

  app.querySelectorAll("[data-pick-weight]").forEach((button) => {
    button.addEventListener("click", () => {
      const w = parseFloat(button.dataset.pickWeight);
      weightSource = "photo";
      ocrHighlight=ocrMarks.get(w);
      Object.assign(state.form, pickerValue(w),{weight:String(w)});
      render();
    });
  });

  bindChart();
  app.querySelectorAll("[data-date-shortcut]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.dateShortcut;
      explicitDate = key === "yesterday";
      if (key === "yesterday") {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        state.form.date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      } else {
        state.form.date = todayLocal();
      }
      render();
    });
  });

  updateRecordList();
  app.querySelector(".record-list")?.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit-date]");
    if (edit) return editRecord(edit.dataset.editDate);
    const button = event.target.closest("[data-delete-date]");
    const selected = button && state.records.find(r => r.dt === button.dataset.deleteDate);
    if (!selected || !window.confirm(t("confirm.deleteRecord") + "\n" + selected.dt + " · " + selected.wt + "kg")) return;
    if (!removeWithTrash(state.records.filter(r => r.dt !== button.dataset.deleteDate))) return;
    if (!state.records.length) recordSearchQuery = recordDateFrom = recordDateTo = "";
    showUndoSnackbar(t("records.deleted"));
  });



  // Rainbow overlay click to dismiss
  document.getElementById("rainbowOverlay")?.addEventListener("click", () => {
    rainbowVisible = false;
    document.getElementById("rainbowOverlay")?.remove();
  });

  app.querySelectorAll("[data-theme-pick]").forEach((button,index,buttons) => {
    button.tabIndex = button.getAttribute("aria-checked") === "true" ? 0 : -1;
    button.onkeydown = e => {
      const step = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
      if (!step) return;
      e.preventDefault();
      const next = buttons[(index + buttons.length + step) % buttons.length];
      next.click();
      app.querySelector(`[data-theme-pick="${next.dataset.themePick}"]`)?.focus();
    };
    button.addEventListener("click", () => {
      if (blocked || conflict) return setStatus(t("status.storageError"), "error");
      const theme = button.dataset.themePick;
      const settings = {...JSON.parse(snapshot.get(STORAGE_KEYS.settings) || "{}"), theme};
      if (!persist({settings})) return setStatus(t("status.storageError"), "error");
      state.settings.theme = theme;
      render();
    });
  });

  app.querySelectorAll("[data-note-tag]").forEach((button) => {
    button.addEventListener("click", () => {
      const caret = app.querySelector("#entryNote").selectionStart;
      const next = toggleNoteTag(state.form.note, button.dataset.noteTag);
      if (next === state.form.note.trim()) {
        const left = 100 - state.form.note.length;
        return setStatus(lang("タグが入りません。残り" + left + "文字です。", "Tag does not fit. Characters left: " + left), "error");
      }
      state.form.note = next;
      render();
      const note = app.querySelector("#entryNote");
      note.focus({preventScroll:true});
      note.setSelectionRange(caret,caret);
    });
  });

  app.querySelectorAll("input, select, textarea").forEach((element) => {
    element.addEventListener("input", handleFieldInput);
    element.addEventListener("change", handleFieldInput);
  });

  // Enter key on note or body fat field triggers save
  const bfInput = document.getElementById("bodyFat");
  const handleEnterSave = (e) => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); saveRecordFromPicker(); } };
  bfInput?.addEventListener("keydown", handleEnterSave);
}

function handleFieldInput(event) {
  const { name, value } = event.target;

  if (["name", "heightCm", "age", "gender"].includes(name)) {
    profileDraft[name] = value;
    return;
  }

  if (name === "pickerInt" || name === "pickerDec") {
    weightSource = "manual";
    voiceTranscript = "";
    state.form[name] = Number(value);
    if (state.form.pickerInt === 300) state.form.pickerDec = 0;
    state.form.weight = `${state.form.pickerInt}.${state.form.pickerDec}`;
    app.querySelector("#pickerDec").value = state.form.pickerDec;
    app.querySelector("#numberWeight").value = state.form.weight;
    refreshWeight();
    return;
  }

  if (["weight", "date", "bodyFat", "note"].includes(name)) {
    state.form = { ...state.form, [name]: value };
    if (name === "note") app.querySelector("#noteLeft").textContent = (100-value.length)+"/100";
    if (name === "date") explicitDate = value !== todayLocal();
    if (name === "date" && event.type === "change") render();
    return;
  }

  if (name === "language" || name === "chartStyle") {
    settingsDraft[name] = value;
    return;
  }

  if (name === "adPreviewEnabled") {
    state.settings.adPreviewEnabled = value === "true";
    render();
    return;
  }

  if (name === "goalWeight") {
    goalDraft = value;
    return;
  }

  if (name === "reminderEnabled") {
    reminderDraft.reminderEnabled = value === "true";
    return;
  }

  if (name === "reminderTime") {
    reminderDraft.reminderTime = value;
    return;
  }

  if (name === "autoTheme") {
    const settings = {...state.settings, autoTheme: value === "true"};
    delete settings._savedTheme;
    if (!persist({settings})) return setStatus(t("status.storageError"),"error");
    state.settings = settings;
    render();
    return;
  }
}

function saveProfile() {
  const result = validateProfile(profileDraft);
  if (!result.valid) {
    setStatus(t(result.error), "error");
    return;
  }

  const profile = {
    ...result.profile,
    heightCm: result.profile.heightCm ?? "",
    age: result.profile.age ?? "",
  };
  if(app.querySelector("#recalcBMI")?.checked && profile.heightCm && state.records.length && state.profile.heightCm!=profile.heightCm &&
    confirm(recordCount(state.records.length)+" · "+lang("過去のBMIもこの身長で再計算しますか？ キャンセルで過去分を維持します。","Recalculate past BMI using this height? Cancel to keep past values."))){
    if(commitRecords(state.records.map(r=>({...r,bmi:calculateBMI(r.wt,heightFor(r.dt,state.settings.heights,profile.heightCm)),...(r.alternate?{alternate:{...r.alternate,bmi:calculateBMI(r.alternate.wt,heightFor(r.dt,state.settings.heights,profile.heightCm))}}:{})})),profile))showUndoSnackbar(t("profile.saved"));
    return;
  }
  if (!persist({profile}, ["profile"])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  applyRestored(profile);
  setStatus(t("profile.saved"));
}

function saveSettings() {
  const {language, chartStyle} = settingsDraft;
  const settings = {...state.settings, language, chartStyle};
  if (!persist({settings})) return setStatus(t("status.storageError"), "error");
  state.settings = settings;
  t = createTranslator(language);
  setStatus(t("settings.saved"));
  if (isNativePlatform && settings.reminderEnabled)
    queueReminder(true, settings.reminderTime, settings.skipRecorded, true)
      .catch(() => setStatus(t("reminder.failed"), "error"));
}

function checkRainbow(newWeight, previous) {
  if(state.settings.quiet||state.settings.logOnly)return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const goal = validateWeight(state.settings.goalWeight).weight;
  if (!goal || !previous.length || Math.abs(newWeight - goal) >= Math.abs(previous.at(-1).wt - goal)) return;
  if (newWeight < previous.at(-1).wt && latestIsUnderweight()) return;
  const lastRecord = previous.at(-1);
  if (lastRecord && newWeight !== lastRecord.wt) {
    const diff = Math.round((lastRecord.wt - newWeight) * 10) / 10;
    rainbowDetail = `${diff < 0 ? "+" : "-"}${Math.abs(diff).toFixed(1)}kg (${lastRecord.wt.toFixed(1)} → ${newWeight.toFixed(1)})`;
    // Check for special milestones
    const milestone = diff > 0 && detectMilestone(previous, newWeight, state.profile.heightCm);
    if (milestone) {
      if (milestone.type === "allTimeLow") {
        rainbowDetail += ` ⭐ ${t("milestone.allTimeLow").replace("{diff}", milestone.diff.toFixed(1))}`;
      } else if (milestone.type === "roundNumber") {
        rainbowDetail += ` 🎯 ${t("milestone.roundNumber").replace("{value}", milestone.value)}`;
      } else if (milestone.type === "bmiCrossing") {
        rainbowDetail += ` 💪 ${t("milestone.bmiCrossing").replace("{threshold}", milestone.threshold)}`;
      }
    }
    rainbowVisible = true;
  }
}

function refreshWeight() {
  const {weight,pickerInt,pickerDec,date} = state.form;
  const result = validateWeight(weight || `${pickerInt}.${pickerDec}`);
  const value = result.weight;
  const precise = result.valid && !Number.isInteger(value*10);
  app.querySelector("#pickerDec").disabled = pickerInt === 300;
  app.querySelector("#weightHint").textContent = !result.valid ? t(result.error)
    : precise ? lang("直接入力の小数第2位まで保存します。","Both decimals will be saved.")
    : pickerInt === 300 ? lang("上限は300.0kgです","Maximum 300.0kg") : "";
  const button = app.querySelector('[data-action="save-record"]');
  button.textContent = [t("entry.save"),date,result.valid ? value.toFixed(precise?2:1)+"kg" : "—"].join(" · ");
  button.disabled = !result.valid;
  app.querySelector('[data-action="quick-save"]').textContent = [t("quick.save"),date,quickWeight.toFixed(Number.isInteger(quickWeight*10)?1:2)+"kg"].join(" · ");
  const bmi = calculateBMI(value,heightFor(date));
  app.querySelector(".save-meta .helper").textContent = bmi ? t("entry.bmiReady")+" · "+formatBMI(bmi) : "";
  const diff = value - state.records.at(-1)?.wt;
  app.querySelector("#weightPreview").innerHTML = !Number.isFinite(diff) ? "" : `<div class="entry-preview">
    <span class="entry-preview-diff ${diff>0?"positive":diff<0?"negative":"zero"}">${signedWeight(diff)} ${t("entry.preview.vsLast")}</span>
    ${Math.abs(diff)>=2 ? `<span class="entry-preview-warn">${t("entry.preview.large")}</span>` : ""}</div>`;
}

function saveRecordFromPicker() {
  // Unresolved photo or voice input only blocks this entry; quick save has its own weight.
  if(activeEntryMode==="photo"&&detectedWeights.length>1&&weightSource!=="photo")return setStatus(lang("候補を選ぶか手入力に切り替えてください。","Select a candidate or return to manual."),"error");
  if (activeEntryMode === "voice" && voiceTranscript && voiceCandidate !== null)
    return setStatus(lang("聞き取った値を確認してください。","Confirm the recognized weight first."), "error");
  if (activeEntryMode === "voice" && voiceTranscript && !parseVoiceWeight(voiceTranscript)) {
    setStatus(lang("kg単位で再入力するか、手入力に切り替えてください。","Retry in kilograms or switch to manual entry."), "error");
    return;
  }
  const result = validateWeight(state.form.weight || `${state.form.pickerInt}.${state.form.pickerDec}`);
  if (!result.valid) return setStatus(t(result.error),"error");
  saveRecordWithWeight(result.weight, weightSource);
}

function quickSaveRecord() {
  saveRecordWithWeight(quickWeight, "quick");
}



function saveRecordWithWeight(weight, source) {
  if (sampleReadonly()) return;
  if (!isValidISODate(state.form.date) || state.form.date > todayLocal()) {
    setStatus(t("entry.invalidDate"), "error");
    return;
  }
  const weightResult = validateWeight(String(weight));
  if (!weightResult.valid) {
    setStatus(t(weightResult.error || "entry.noWeight"), "error");
    return;
  }

  const bfResult = validateBodyFat(state.form.bodyFat);
  if (!bfResult.valid) {
    setStatus(t(bfResult.error), "error");
    return;
  }

  // Validate profile but don't block weight save — only use valid fields for BMI
  const profileResult = validateProfile(state.profile);
  const profileForRecord = profileResult.valid ? {
    ...profileResult.profile,
    heightCm: profileResult.profile.heightCm ?? "",
    age: profileResult.profile.age ?? "",
  } : createDefaultProfile();

  if (!state.records.length && weight === 65 && !window.confirm(lang("初期値の65.0kgで記録しますか？","Save the default value of 65.0 kg?"))) return;
  const existing = state.records.find(r => r.dt === state.form.date);
  if (existing && !window.confirm(t("entry.replace").replace("{date}", existing.dt)
      .replace("{weight}", String(existing.wt))+"\n"+existing.wt+"kg · "+(existing.bf??"—")+"% · "+(existing.note||"")+"\n→ "+weightResult.weight+"kg · "+((state.settings.hideFat?existing.bf:bfResult.bodyFat)??"—")+"% · "+state.form.note)) return;
  const reference=state.records.filter(r=>r.dt<state.form.date).at(-1);
  if(!existing && reference && Math.abs(reference.wt-weightResult.weight)>=2 && !confirm(reference.dt+" "+reference.wt+"kg → "+weightResult.weight+"kg\n"+lang("差が大きい記録です。このまま保存しますか？","Large change. Save this value?")))return;
  const previous = state.records;

  const record = buildRecord({
    date: state.form.date || todayLocal(),
    weight: weightResult.weight,
    profile: profileForRecord,
    source,
    imageName: source === "photo" ? state.form.imageName : "",
    bodyFat: bfResult.bodyFat,
    note: state.form.note,
  });

  if(state.form.tags)record.tags=tagsOf(state.form.tags.split(/\s+/).filter(Boolean).map(k=>k.startsWith("#")?k:"#"+k).join(" "));
  if(state.settings.hideFat) record.bf=existing?.bf??null;
  if(state.settings.noFilename)record.imageName="";
  if(state.form.measured)record.measured=state.form.measured;
  if(state.form.scale)record.scale=state.form.scale;
  if(state.settings.heights?.length)record.bmi=calculateBMI(record.wt,heightFor(record.dt));
  const updated = upsertRecord(state.records,existing?revision(existing,{...existing,...record}):record);
  if (!commitRecords(updated)) return;
  explicitDate = false;
  if (!existing && record.dt > (previous.at(-1)?.dt ?? "")) checkRainbow(weightResult.weight, previous);
  stopCapture();
  activeEntryMode = weightSource = "manual";
  voiceTranscript = "";
  state.form = {
    ...state.form,
    date: todayLocal(),
    ...pickerValue(quickWeight),
    imageName: "",
    bodyFat: "",
    note: "",
  };
  haptic(true);
  if(state.settings.chain && record.dt<todayLocal()){
    state.form.date=shift(record.dt,1);explicitDate=true;
  }
  state.form.tags="";state.form.measured="";
  lastSavedDay=record.dt;
  showUndoSnackbar(`${t("entry.saved")} · ${record.dt} · ${record.wt}kg`);
}

function showUndoSnackbar(message) {
  clearTimeout(statusClearTimer);
  clearTimeout(undoTimer);
  statusMessage = message;
  statusKind = "ok";
  render();
  undoTimer = setTimeout(() => {
    lastUndoState = null;
    undoTimer = null;
    if (statusMessage === message || statusKind === "ok") {
      statusMessage = "";
      document.getElementById("feedback")?.remove();
    } else {
      document.querySelector("#feedback .undo-btn")?.remove();
    }
  }, 8000);
}

function undoLastSave() {
  if (sampleReadonly()) return;
  if (!lastUndoState) return;
  clearTimeout(undoTimer);
  const {records, profile, settings:prior,transfer:oldTransfer, applied, quickWeight: oldWeight} = lastUndoState;
  const settings=prior?{...state.settings}:null;
  if(settings)for(const k of new Set([...Object.keys(prior),...Object.keys(applied)])){
    if(applied[k]!==state.settings[k]||prior[k]===applied[k])continue;
    if(Object.hasOwn(prior,k))settings[k]=prior[k];else delete settings[k];
  }
  const transfer=oldTransfer?{...state.transfer,trash:oldTransfer.trash||[]}:null;
  if (!persist({records, profile, settings,transfer}, ["records",...(transfer?["transfer"]:[]), ...(profile ? ["profile"] : []), ...(settings ? ["settings"] : [])])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  state.records = records;
  applyRestored(profile, settings);
  refreshReminder();
  if(transfer)state.transfer=transfer;
  quickWeight = oldWeight;
  Object.assign(state.form, pickerValue(quickWeight));
  weightSource = "manual";
  lastUndoState = null;
  clearTimeout(undoTimer);
  setStatus(t("undo.done"));
}

function clearPhoto() {
  if(oldImage.startsWith("blob:"))URL.revokeObjectURL(oldImage);
  oldImage="";
  photoSession++;
  if (imagePreviewUrl.startsWith("blob:")) URL.revokeObjectURL(imagePreviewUrl);
  imagePreviewUrl = "";
  state.form.imageName = "";
  detectedWeights = [];
  ocrMarks.clear();ocrHighlight=null;
  if (weightSource === "photo") weightSource = "manual";
}

function updateChoices(matches){
  lastSpoken=Date.now();
  if(state.settings.decimalSpeech){
    const base=Math.floor(+state.form.weight||state.form.pickerInt);
    voiceChoices=[...new Set(matches.map(s=>String(s).normalize("NFKC").replace(/\s/g,"")).filter(s=>/^\d{1,2}$/.test(s)).map(s=>Number(base+"."+s)).filter(w=>validateWeight(w).valid))];
    return;
  }
  voiceChoices=[...new Set(matches.map(s=>parseVoiceWeight(s,state.records.at(-1)?.wt)).filter(Number.isFinite))];
}
function haptic(done){
  if(state.settings.silent)return;
  if(isNativePlatform)RainbowDevice.haptic({done}).catch(()=>{});
  else navigator.vibrate?.(done?[20,40,20]:30);
}
function watchSpeech(){
  if(!voiceActive){
    if(voiceClock)haptic(true);
    clearInterval(voiceClock);voiceClock=null;return;
  }
  if(voiceClock)return;
  lastSpoken=voiceStart=Date.now();
  haptic(false);
  voiceClock=setInterval(()=>{
    const timer=app.querySelector("#voiceTime");
    if(timer)timer.textContent=Math.floor((Date.now()-voiceStart)/1000)+"s";
    if(!voiceActive)return watchSpeech();
    if(Date.now()-lastSpoken>=15000){
      stopVoice();setStatus(lang("15秒間認識がなく停止しました。","Stopped after 15 seconds without recognition."));
    }
  },500);
}
function stopVoice() {
  voiceSession++;
  listening = false;
  if (recognition) {
    recognition.onstart = recognition.onresult = recognition.onend = recognition.onerror = null;
    try { recognition.abort(); } catch { /* Already ended. */ }
    recognition = null;
  }
  if (voiceActive && isNativePlatform) NativeSpeechRecognition.stop().catch(() => {});
  voiceActive = false;
  watchSpeech();
}

function stopCapture() {
  voiceCandidate=null;
  voiceChoices=[];
  stopVoice();
  clearPhoto();
  voiceTranscript = "";
}

async function detectWeightsFromImage(blob) {
  const bitmap = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1,Math.round(bitmap.width * scale));
    canvas.height = Math.max(1,Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    const detector = isNativePlatform?null:new window.TextDetector();
    for (const filter of ["none", "grayscale(1) contrast(170%)"]) {
      ctx.filter = filter;
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const blocks = detector?await detector.detect(canvas):(await RainbowDevice.recognize({image:canvas.toDataURL("image/jpeg",0.94).split(",")[1]})).items;
      const candidates = extractWeightCandidates(blocks.map(b => b.rawValue).join(" "));
      if (candidates.length){
        const marks=new Map();
        for(const item of blocks){
          const b=item.boundingBox;
          const box=b?{x:b.x/canvas.width,y:b.y/canvas.height,width:b.width/canvas.width,height:b.height/canvas.height}:item;
          if([box.x,box.y,box.width,box.height].every(Number.isFinite)){
            for(const n of extractWeightCandidates(item.rawValue))marks.set(n,box);
          }
        }
        return {candidates,marks};
      }
    }
    return {candidates:[],marks:new Map()};
  } finally {
    bitmap.close();
  }
}

async function readPhoto(url, name, blob, transformed=false) {
  if(!transformed)recentRect=null;
  if(weightSource==="photo")Object.assign(state.form,pickerValue(quickWeight),{weight:""});
  const prior=transformed?imagePreviewUrl:"";
  if(prior)imagePreviewUrl="";
  clearPhoto();oldImage=prior;
  const current = photoSession;
  imagePreviewUrl = url;
  state.form.imageName = name;
  render();
  if (!supportsTextDetection) return;
  try {
    const {candidates,marks} = await detectWeightsFromImage(blob || await (await fetch(url)).blob());
    if (current !== photoSession) return;
    ocrMarks=marks;detectedWeights = candidates;
    const picked = pickWeightCandidate(candidates, state.records.at(-1)?.wt);
    if (picked && candidates.length===1) {
      weightSource = "photo";
      ocrHighlight=marks.get(picked);
      Object.assign(state.form, pickerValue(picked),{weight:String(picked)});
    }
    if(candidates.length>1)return setStatus(lang("候補から正しい体重を選んでください。","Select the correct weight from the candidates."));
    setStatus(t(picked ? "status.photoReady" : "status.photoNoDetection"));
  } catch {
    if (current === photoSession) setStatus(lang("画像を開けません。別の写真を選んでください。","Unable to read this image. Try another photo."),"error");
  }
}

function handlePhotoSelection(event) {
  const file = event.target.files?.[0];
  if (file) readPhoto(URL.createObjectURL(file),file.name,file);
}

async function pickNativePhoto(source) {
  const token = ++photoSession;
  try {
    const photo = await Camera.getPhoto({resultType:CameraResultType.Uri,source,quality:92,width:1600,correctOrientation:true});
    if (token !== photoSession || !photo.webPath) return;
    await readPhoto(photo.webPath,photo.path?.split("/").pop() || "camera-photo.jpeg");
  } catch (error) {
    if (token === photoSession && !/cancel|キャンセル/i.test(error.message)) setStatus(t("status.permissionDenied"),"error");
  }
}

async function toggleVoiceInput() {
  if (isNativePlatform) {
    await toggleNativeVoiceInput();
    return;
  }

  if (!supportsSpeech) {
    setStatus(t("entry.voiceUnsupported"), "error");
    return;
  }

  if (voiceActive) {
    stopVoice();
    render();
    return;
  }

  try {
  recognition = new BrowserSpeechRecognition();
  recognition.processLocally = true;
  recognition.lang = state.settings.speechLocale || (state.settings.language === "ja" ? "ja-JP" : "en-US");
  recognition.interimResults = true;
  recognition.maxAlternatives = 5;

  recognition.onstart = () => {
    voiceActive = true;
    statusMessage = "";
    render();
  };

  recognition.onresult = (event) => {
    updateChoices(Array.from(event.results).flatMap(group=>Array.from(group,item=>item.transcript)));
    voiceTranscript = Array.from(event.results)
      .map((result) => result[0]?.transcript || "")
      .join(" ");

    // Confirm card first; never apply or save recognized speech directly.
    voiceCandidate = state.settings.decimalSpeech ? null : parseVoiceWeight(voiceTranscript, state.records.at(-1)?.wt ?? null) ?? null;
    render();
  };

  recognition.onerror = event => {
    stopVoice();
    setStatus(event.error === "not-allowed" ? t("status.permissionDenied") : lang("kg単位でもう一度話してください。","Try speaking again in kilograms."), "error");
  };

  recognition.onend = () => {
    voiceActive = false;
    render();
  };

  recognition.start();
  } catch { stopVoice(); setStatus(t("status.voiceError"), "error"); }
}

async function toggleNativeVoiceInput() {
  if (voiceActive || listening) { stopVoice(); render(); return; }
  const token = ++voiceSession;
  const language = state.settings.speechLocale || (state.settings.language === "ja" ? "ja-JP" : "en-US");
  listening = true;
  try {
    const available = await NativeSpeechRecognition.available({language});
    if (token !== voiceSession) return;
    if (!available.available) return setStatus(t("entry.voiceUnsupported"),"error");
    const permissions = await NativeSpeechRecognition.requestPermissions();
    if (token !== voiceSession) return;
    if (permissions.speechRecognition !== "granted" || permissions.microphone !== "granted")
      return setStatus(t("status.permissionDenied"),"error");
    await NativeSpeechRecognition.removeAllListeners();
    if (token !== voiceSession) return;
    await NativeSpeechRecognition.addListener("partialResults", ({matches}) => {
      if (token !== voiceSession) return;
      updateChoices(matches||[]);
      voiceTranscript = matches?.find(text => parseVoiceWeight(text, state.records.at(-1)?.wt)) || matches?.[0] || "";
      // Confirm card first; never apply or save recognized speech directly.
      voiceCandidate = state.settings.decimalSpeech ? null : parseVoiceWeight(voiceTranscript, state.records.at(-1)?.wt ?? null) ?? null;
      render();
    });
    await NativeSpeechRecognition.addListener("listeningState", ({status}) => {
      if (token !== voiceSession) return;
      voiceActive = status === "started";
      if (!voiceActive) { listening = false; voiceSession++; }
      if (status === "failed") return setStatus(lang("音声を認識できませんでした。再度お試しください。","Recognition failed. Please try again."),"error");
      render();
    });
    if (token !== voiceSession) return;
    voiceTranscript = "";
    voiceActive = true;
    await NativeSpeechRecognition.start({language,maxResults:5,partialResults:true});
    if (token === voiceSession) render();
  } catch {
    if (token !== voiceSession) return;
    stopVoice();
    setStatus(t("status.voiceError"),"error");
  } finally {
    if (token === voiceSession) listening = false;
  }
}

async function exportExcel() {
  if (sampleReadonly()) return;
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const {headers,rows,fields}=exportTable(records);
    const XLSX = await import("./excel.js");
    const ws = XLSX.utils.aoa_to_sheet([headers,...rows]);
    fields.forEach((k,c)=>{
      if(!["weight","bodyFat"].includes(k))return;
      rows.forEach((_,i)=>{
        const cell=ws[XLSX.utils.encode_cell({c,r:i+1})];
        if(cell?.t==="n")cell.z=k==="weight"?'0.0# "kg"':'0.0"%"';
      });
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, t("chart.records"));
    if(app.querySelector("#monthSheet").checked){
      const sheet=XLSX.utils.json_to_sheet(splitHistory(records));
      XLSX.utils.book_append_sheet(wb,sheet,lang("月別","Monthly"));
    }
    await downloadFile(XLSX.freezeHeaders(XLSX.write(wb, {type: "array", bookType: "xlsx"})),
      `weight-rainbow-${todayLocal()}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    setStatus(t("export.excelDone"));
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(t("export.error"), "error");
  }
}



async function exportCSV() {
  if (sampleReadonly()) return;
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const {headers,rows}=exportTable(records);
    const header=headers.map(csvEscape).join(",");
    const lines=rows.map(row=>row.map(csvEscape).join(","));
    const csv = "\uFEFF" + [header, ...lines].join("\r\n");
    await downloadFile(csv, `weight-rainbow-${todayLocal()}.csv`, "text/csv;charset=utf-8");
    setStatus(t("export.csvDone"));
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(t("export.error"), "error");
  }
}

function openSheet(title, fields, action, onSubmit) {
  const origin = document.activeElement;
  const selector = ["data-edit-date","data-day","data-action"].find(key=>origin?.hasAttribute(key));
  const dialog = document.createElement("dialog");
  dialog.className = "record-sheet";
  dialog.setAttribute("aria-labelledby", "sheetTitle");
  dialog.innerHTML = `<form>
    <h2 id="sheetTitle">${escapeAttr(title)}</h2>
    ${fields}
    <p id="sheetError" role="alert" class="sheet-error"></p>
    <button type="submit" class="btn save-btn-main">${action}</button>
    <button type="button" class="btn secondary" data-cancel>${t("camera.cancel")}</button>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  form.oninput = e => { e.target.removeAttribute("aria-invalid"); dialog.querySelector(".sheet-error").textContent = ""; };
  const fallback = !dialog.showModal;
  const close = () => {
    if (fallback) { app.inert = false; app.removeAttribute("aria-hidden"); app.style.pointerEvents = ""; }
    dialog.remove();
    const replacement = selector && app.querySelector(`[${selector}="${CSS.escape(origin.getAttribute(selector))}"]`);
    (origin.isConnected ? origin : replacement || app.querySelector("[data-edit-date], #recordSearch, [data-tab]"))?.focus({preventScroll:true});
  };
  dialog.querySelector("[data-cancel]").onclick = close;
  dialog.addEventListener("close", close);
  form.onsubmit = event => {
    event.preventDefault();
    const error = onSubmit(new FormData(form));
    if (error) {
      dialog.querySelector(".sheet-error").textContent = sampleMode && error === t("status.storageError") ? t("sample.readonly") : error;
      const field = form.elements.wt && (!validateWeight(form.elements.wt.value).valid ? form.elements.wt
        : !validateBodyFat(form.elements.bf.value).valid ? form.elements.bf : null);
      if (field) {
        field.setAttribute("aria-invalid","true");
        field.setAttribute("aria-describedby","sheetError");
        field.focus();
      }
    }
    else close();
  };
  if (dialog.showModal) dialog.showModal();
  else {
    app.inert = true;
    app.setAttribute("aria-hidden","true");
    app.style.pointerEvents = "none";
    dialog.setAttribute("open","");
    dialog.setAttribute("role","dialog");
    dialog.setAttribute("aria-modal","true");
    dialog.style.cssText = "position:fixed;inset:0;z-index:9999;display:block;margin:auto;height:fit-content;box-shadow:0 0 0 100vmax #0006";
    const focusable = [...dialog.querySelectorAll("input,textarea,button")];
    focusable[0].focus();
    dialog.onkeydown = e => {
      if (e.key==="Escape") close();
      if (e.key!=="Tab") return;
      e.preventDefault();
      focusable[(focusable.indexOf(document.activeElement)+(e.shiftKey?-1:1)+focusable.length)%focusable.length].focus();
    };
  }
}

function editRecord(date) {
  const record = state.records.find(r => r.dt === date);
  if (!record) return;
  const oldTop=app.querySelector(`[data-edit-date="${date}"]`)?.getBoundingClientRect().top;
  const versions=Array.isArray(record.versions)?record.versions.filter(v=>v?.before&&inspectHistory([v.before]).records.length):[];
  openSheet(t("records.edit") + " · " + date, `
    <label>${t("entry.date")}<input name="moveDate" type="date" required max="${todayLocal()}" value="${date}"></label>
    ${versions.length?`<details><summary>${lang("編集履歴（最新10件）","Last ten edits")}</summary>
    <p>${escapeAttr(detailsText(record))}</p>
    ${versions.map((v,i)=>`<label class="toggle7"><input type="radio" name="restoreVersion" value="${i}">${escapeAttr(v.at)} · ${escapeAttr(detailsText(v.before))}</label>`).join("")}
    <p>${lang("選択して保存すると現在の日付で復元します。","Select and save to restore at the current date.")}</p></details>`:""}
    <label>${t("entry.weight")}<input name="wt" inputmode="decimal" required value="${record.wt}"></label>
    <label>${t("bodyFat.label")}<input name="bf" inputmode="decimal" value="${escapeAttr(record.bf ?? "")}"></label>
    <label>${lang("タグ（本文と別・空白区切り）","Tags separate from the note")}<input name="separateTags" maxlength="300" value="${escapeAttr((record.tags||[]).join(" "))}"></label>
    <label>${t("entry.note")}<textarea name="note" maxlength="100" rows="3">${escapeAttr(record.note)}</textarea></label>
    <label>${lang("測定時刻","Measured at")}<input type="time" name="measured" value="${escapeAttr(record.measured)}"></label>
  `, t("records.update"), fields => {
    const move=fields.get("moveDate");
    if(!isValidISODate(move)||move>todayLocal())return t("entry.invalidDate");
    if(fields.has("restoreVersion")){
      const old=versions[+fields.get("restoreVersion")].before;
      if(!commitRecords(upsertRecord(state.records,revision(record,{...old,dt:date}))))return t("status.storageError");
      showUndoSnackbar(t("records.updated"));return;
    }
    const weight = validateWeight(fields.get("wt"));
    const fat = validateBodyFat(fields.get("bf"));
    if (!weight.valid || !fat.valid) return t(weight.error || fat.error);
    const updated = buildRecord({date, profile: state.profile, weight: weight.weight,
      source: record.source || "manual", bodyFat: fat.bodyFat, note: fields.get("note"),
      imageName: record.imageName || ""});
    if(record.wt!==updated.wt){updated.source="manual";updated.imageName="";}
    if (record.wt === updated.wt&&move===date) updated.bmi = record.bmi;
    else if(heightFor(move))updated.bmi=calculateBMI(updated.wt,heightFor(move));
    else if (record.bmi && !updated.bmi && !window.confirm(lang("身長がないのでBMIを再計算できません。空欄で保存しますか？","Height missing. Save without BMI?"))) return t("profile.height");
    updated.tags=tagsOf(fields.get("separateTags").split(/\s+/).filter(Boolean).map(k=>k.startsWith("#")?k:"#"+k).join(" "));
    updated.createdAt = record.createdAt;
    updated.dt=move;
    const target=move!==date&&state.records.find(r=>r.dt===move);
    if(target&&!confirm(detailsText(target)+"\n← "+detailsText(updated)+"\n"+lang("移動先を上書きしますか？","Overwrite destination?")))return lang("日付を選び直してください","Choose another date");
    const {versions:unused,...previous}=record;
    const revised=revision(record,{...previous,...updated,measured:document.querySelector('dialog [name="measured"]').value,pinned:!!record.pinned});
    if (!commitRecords(upsertRecord(state.records.filter(r=>r.dt!==date&&r.dt!==move), revised))) return t("status.storageError");
    const matches=matchingRecords();
    const visible = matches.some(r => r.dt === move);
    if(visible&&Number.isFinite(oldTop)){
      const sorted=historyPage(matches,0,matches.length,extraFilters.sort);
      const position=sorted.findIndex(r=>r.dt===move);
      if(position>=5)showAllRecords=true;
      pageIndex=Math.floor(position/50);
    }
    if(visible && Number.isFinite(oldTop))requestAnimationFrame(()=>{
      const row=app.querySelector(`[data-edit-date="${move}"]`);
      if(row){const group=row.closest("details");if(group)group.open=true;window.scrollBy(0,row.getBoundingClientRect().top-oldTop);}
    });
    showUndoSnackbar(t("records.updated") + (visible ? "" : lang(" · 絞り込み対象外です。条件を解除すると表示されます。"," · Outside current filters. Clear filters to show.")));
  });
}

function previewImport(rows, errors = [], profile, settings, format="JSON", allRows=rows, range={}) {
  const validated = profile && typeof profile === "object" && !Array.isArray(profile) ? validateProfile(profile) : null;
  const restored = validated?.valid ? {...validated.profile, heightCm: validated.profile.heightCm ?? "", age: validated.profile.age ?? ""} : null;
  const original = state.records;
  const session = importSession;
  // Check BMI against the height on each date, using the backup's own history when it has one.
  const heights = (Array.isArray(settings?.heights) ? settings.heights : restored ? [] : state.settings.heights || [])
    .filter(item => typeof item?.dt === "string" && Number(item.cm) > 0)
    .sort((a, b) => a.dt.localeCompare(b.dt));
  const plan = planImport(state.records, rows, todayLocal(), errors.length,
    date => heightFor(date, heights, restored?.heightCm || state.profile.heightCm));
  const options = {};
  if (settings && typeof settings === "object") {
    if (settings.goalWeight === null || validateWeight(settings.goalWeight).valid) options.goalWeight = validateWeight(settings.goalWeight).weight ?? null;
    if (THEME_LIST.some(item => item.id === settings.theme)) options.theme = settings.theme;
    if (["ja","en"].includes(settings.language)) options.language = settings.language;
    if (["compact","detailed"].includes(settings.chartStyle)) options.chartStyle = settings.chartStyle;
  }
  const extras = restorableSettings(settings, todayLocal());
  const extraLabels = {
    goal:lang("目標（開始日・基準体重・履歴・中間目標を含む）","Goal, including baseline, history and milestones"),
    weekNotes:lang("週メモ","Week notes"),heights:lang("日付別の身長","Height by date"),events7:lang("出来事の縦線","Event markers"),
  };
  const labels = {goalWeight:t("goal.title"), theme:t("settings.theme"), language:t("settings.language"), chartStyle:t("settings.chartStyle")};
  const choice = (key, label) => `<label class="replace-option"><input type="checkbox" name="${key}">${escapeAttr(label)}</label>`;
  const warning = [...errors.slice(0,5).map(error => error.split(' "')[0]),
    ...[...plan.reasons].map(([key,r]) => lang("行 ","Row ") + r.first + " · " + key + " (" + r.count + ")")].join(" · ");
  const profileFields = restored ? Object.keys(restored).filter(key => profile[key] != null && profile[key] !== "") : [];
  const profileLabels = {name:t("profile.name"),heightCm:t("profile.height"),age:t("profile.age"),gender:t("profile.gender")};
  const repeated = [...plan.variants].filter(([,list])=>list.length>1);
  if (!plan.added && !plan.duplicates && !restored && !Object.keys(options).length && !Object.keys(extras).length)
    return setStatus(t("import.empty") + " " + warning, "error");
  const summary = t("import.preview").replace("{new}", plan.added)
    .replace("{same}", plan.duplicates).replace("{skip}", plan.skipped);
  const local=new Map(state.records.map(r=>[r.dt,r]));
  const kb=Math.ceil(new Blob([JSON.stringify(plan.merge(false))]).size/1024);
  openSheet(t("import.button"), `
    <p>${summary} · ≈${kb} KB</p><p class="helper">${lang("空き容量が不足する場合は、今の記録を退避してから期間を絞ってください。lbはkgに換算し小数第2位まで表示します。","If storage is low, export current data and narrow the date range. Pounds are converted to kg rounded to two decimals.")}</p>
    <p class="helper">${lang("空きが少ない場合は先に元データを退避し、期間を分けてください。","If space is low, back up and import smaller periods.")}</p>
    <button type="button" class="chip" id="backupBefore">${lang("取り込み前の状態をJSON保存","Back up current data")}</button>
    <button type="button" class="chip" id="reportImport">${lang("件数とエラーを保存","Save counts and errors")}</button>
    <details><summary>${lang("取込期間","Import range")} ${range.from||""} – ${range.to||""}</summary>
      <label>${t("records.from")}<input type="date" id="importFrom" value="${range.from||""}"></label>
      <label>${t("records.to")}<input type="date" id="importTo" value="${range.to||""}"></label>
      <button class="chip" type="button" id="restrictDates">${lang("再集計","Recount")}</button></details>
    <details><summary>${lang("取込候補の先頭5行と重複日の比較","First five rows and duplicate comparisons")}</summary>
      <div class="scroll7"><table><thead><tr><th>${t("entry.date")}</th><th>kg</th><th>%</th><th>${t("entry.note")}</th></tr></thead><tbody>
      ${readingRows(rows.slice(0,5).filter(Boolean)).filter(r=>typeof r.dt==="string"&&typeof r.wt==="number").map(r=>`<tr><td>${format==="CSV"&&r.original?escapeAttr(r.original)+" → ":""}${escapeAttr(r.dt)}${r.period==="am"?lang(" 朝"," AM"):r.period==="pm"?lang(" 夜"," PM"):""}</td><td>${r.wt}</td><td>${escapeAttr(r.bf??"—")}</td><td>${escapeAttr(r.note)}</td></tr>`).join("")}
      </tbody></table></div>
      ${[...plan.variants].filter(([dt])=>local.has(dt)).map(([dt,list])=>`<p>${escapeAttr(dayText(local.get(dt)))} → ${escapeAttr(dayText(list.at(-1)))}</p>`).join("")}
    </details>
    ${plan.skipped ? `<p class="helper">${t("import.skipped")} ${escapeAttr(warning)}</p>` : ""}
    ${plan.bmiWarnings.length ? `<p>${lang("BMI不整合のため空欄にします","Inconsistent BMI will be omitted")} (${plan.bmiWarnings.length}) ${plan.bmiWarnings.slice(0,5).join(", ")}</p>` : ""}
    ${plan.longNotes.size ? `<p>${lang("メモは100文字までです。中止してファイルを修正できます。","Notes over 100 characters will be shortened. Cancel to edit the file.")} ${[...plan.longNotes].slice(0,6).join(", ")} (${plan.longNotes.size})</p>` : ""}
    ${plan.skipped ? `<p>${lang("無効行","Invalid")} ${plan.skipped-plan.repeated} · ${lang("ファイル内重複","Repeated rows")} ${plan.repeated}</p>` : ""}
    ${repeated.map(([date,list])=>`<details><summary>${date} · ${lang("採用する記録","Choose entry")}</summary>
      ${list.map((r,i)=>`<label class="replace-option"><input type="radio" name="${date}" value="${i}" ${i===list.length-1?"checked":""}>${r.alternate?escapeAttr(dayText(r)):`${r.wt}kg · ${r.bf ?? "—"}% ${escapeAttr(r.note)}`}</label>`).join("")}</details>`).join("")}
    ${plan.duplicates ? choice("replace", t("import.replace")) + `<label class="replace-option"><input type="checkbox" name="preserve" checked>${lang("ファイルにない項目は端末の値を残す","Keep existing values for omitted fields")}</label>` : ""}
    ${restored ? choice("profile", lang("プロフィールを復元 ", "Restore profile ") + [restored.name,restored.heightCm && restored.heightCm+"cm",restored.age].filter(Boolean).join(" · ")) : ""}
    ${profileFields.length ? `<details><summary>${lang("個別に復元（上の一括選択を外す）","Restore individual fields (leave full restore off)")}</summary>
      ${profileFields.map(key=>choice("field-"+key,profileLabels[key]+" → "+restored[key])).join("")}</details>` : ""}
    ${Object.keys(options).map(key => choice(key, labels[key] + " → " + (options[key] ?? "—"))).join("")}
    ${Object.keys(extras).map(key => choice("extra-"+key, extraLabels[key] + (key === "goal" ? "" : " · " + (Array.isArray(extras[key]) ? extras[key] : Object.keys(extras[key])).length + lang("件","")))).join("")}
    ${settings ? `<p class="helper">${lang("通知設定は変更しません。","Notification settings stay unchanged.")}</p>` : ""}
  `, t("import.button"), fields => {
    if (session !== importSession || original !== state.records) return lang("履歴が変わりました。再度読み込んでください。","History changed. Please import again.");
    const replace = fields.has("replace");
    const count = plan.added + (replace ? plan.duplicates : 0);
    const selected = Object.entries(options).filter(([key]) => fields.has(key));
    const restoredExtras = Object.fromEntries(Object.entries(extras).filter(([key]) => fields.has("extra-"+key)));
    const next = selected.length || Object.keys(restoredExtras).length ? {...state.settings, ...Object.fromEntries(selected),
      ...(restoredExtras.goal && "goalWeight" in options ? {goalWeight:options.goalWeight} : {}), ...mergeSettings(state.settings, restoredExtras)} : null;
    const parts = profileFields.filter(key=>fields.has("field-"+key));
    const chosen = fields.has("profile") ? restored : parts.length ? {...state.profile,...Object.fromEntries(parts.map(k=>[k,restored[k]]))} : null;
    const selections = new Map(repeated.map(([date])=>[date, Number(fields.get(date))]));
    if (!count && !chosen && !next) return t("import.empty");
    if (!commitRecords(plan.merge(replace, selections, fields.has("preserve")), chosen, next)) return t("status.storageError");
    recordDateFrom = recordDateTo = recordSearchQuery = "";
    extraFilters = {sources:[]};
    pageIndex = 0;
    const result=[...plan.variants.keys()].map(dt=>[dt,!local.has(dt)?0:replace?1:2]);
    const logged=updateTransfer({log:[{at:new Date().toISOString(),count,type:format,result},...(state.transfer.log||[])].slice(0,50)});
    showUndoSnackbar(!logged?lang("復元済み。取込履歴は保存できませんでした。","Restored. Could not save log."):count ? t("import.csv.success").replace("{count}", count) : t("settings.saved"));
  });
  bindImportTools(rows,errors,profile,settings,format,allRows,plan);
}

async function readImport(event, csv) {
  if (sampleReadonly()) { event.target.value = ""; return; }
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  const current = ++importSession;
  if (file.size > 1024 * 1024 && !window.confirm(lang("大きなファイルを読み込みますか？","Read large file?") + " " + Math.ceil(file.size / 1024) + " KB")) return;
  if (file.size > 16 * 1024 * 1024) return setStatus(lang("16MB以下のファイルに分割してください。","Split the file into parts of 16 MB or less."),"error");
  try {
    const options=importOptions();
    const text = csv?new TextDecoder(options.encoding,{fatal:true}).decode(await file.arrayBuffer()):await file.text();
    if (current !== importSession) return;
    let data;
    if(csv)return previewDelimited(text,options);

    try{data=JSON.parse(text);}catch(error){
      const position=Number(/position (\d+)/i.exec(error.message)?.[1]);
      const prefix=text.slice(0,Number.isInteger(position)?position:text.length);
      const count=(prefix.match(/"dt"\s*:\s*"\d{4}-\d{2}-\d{2}"/g)||[]).length;
      const location=Number.isInteger(position)?lang("エラー付近の行","Approximate error line")+" "+prefix.split("\n").length:"";
      return setStatus(t("import.invalid")+" "+location+" "+lang("日付の候補数（未検証）","Possible dates (unverified)")+" "+count+lang("。途中で欠けている可能性があります。変更はありません。",". File may be incomplete. Nothing changed."),"error");
    }
    if(!csv&&data?.rainbowEncrypted){
      openSheet(lang("保護されたバックアップ","Protected backup"),`<label>${lang("パスフレーズ","Passphrase")}<input type="password" autocomplete="off" name="password" required></label>`,lang("確認","Preview"),fields=>{
        unlockBackup(data,fields.get("password")).then(payload=>{
          if(current!==importSession)return;
          if(inspectBackup(payload)!=="ok"||!Array.isArray(payload.records))return setStatus(t("import.invalid"),"error");
          previewImport(payload.records,[],payload.profile,payload.settings,"JSON");
        }).catch(()=>setStatus(lang("パスフレーズまたはファイルを確認してください。変更はありません。","Check the passphrase or file. Nothing changed."),"error"));
      });return;
    }
    if (!csv) {
      const status = inspectBackup(data);
      if (status === "unsupported") return setStatus(lang("未対応のバックアップ形式です。アプリの更新をご確認ください。","Unsupported backup version. Check for an app update."),"error");
      if (status === "invalid") return setStatus(t("import.invalid"),"error");
      if (status === "mismatch" && !window.confirm(lang("記録件数または期間が一致しません。ファイルの一部が欠けている可能性があります。読み取った件数で確認を続けますか？","Count or date range mismatch. Some records may be missing. Continue to preview?")+" "+data.records.length)) return;
    }
    if (!csv && data?.profile && data.records === undefined) data.records = [];
    if (!Array.isArray(data?.records)) return setStatus(t("import.invalid"), "error");
    previewImport(data.records, csv ? data.errors : [], csv ? undefined : data.profile, csv ? undefined : data.settings,csv?"CSV":"JSON");
  } catch {
    if (current === importSession) setStatus(t("import.invalid"), "error");
  }
}

async function exportText() {
  const records=matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const lines = records.map((r) => {
      const bmiStr = r.bmi ? ` / ${t("bmi.title")}: ${r.bmi.toFixed(1)}` : "";
      const bfStr = r.bf ? ` / ${t("bodyFat.label")}: ${Number(r.bf).toFixed(1)}%` : "";
      const noteStr = r.note ? `  [${r.note}]` : "";
      const dow = t("day." + new Date(r.dt + "T00:00:00").getDay());
      return `${r.dt} (${dow})  ${r.wt}kg${bmiStr}${bfStr}  (${r.source})${noteStr}`;
    });
    const stats = calcStats(records, state.profile);
    const summaryLines = [];
    if (stats) {
      summaryLines.push("");
      summaryLines.push("=".repeat(48));
      summaryLines.push(`${t("chart.latest")}: ${stats.latestWeight.toFixed(1)}kg / ${t("chart.avg")}: ${stats.avgWeight.toFixed(1)}kg`);
      summaryLines.push(`${t("chart.min")}: ${stats.minWeight.toFixed(1)}kg / ${t("chart.max")}: ${stats.maxWeight.toFixed(1)}kg`);
      summaryLines.push(`${t("chart.change")}: ${stats.change > 0 ? "+" : ""}${stats.change.toFixed(1)}kg / ${t("summary.count")}: ${records.length}`);
      if (stats.latestBMI) summaryLines.push(`BMI: ${stats.latestBMI.toFixed(1)} (${t(getBMIStatus(stats.latestBMI))})`);
    }
    const text = `${t("app.title")} - ${todayLocal()}\n${"=".repeat(48)}\n${lines.join("\n")}${summaryLines.join("\n")}`;
    await downloadFile(text, `weight-rainbow-${todayLocal()}.txt`, "text/plain");
    setStatus(t("export.textDone"));
  } catch {
    setStatus(t("export.error"), "error");
  }
}

async function downloadFile(content, filename, mimeType) {
  if (sampleReadonly()) throw new DOMException("sample", "AbortError");
  filename = filename.replace(/(\.[^.]+)$/, "-" + Date.now() + "$1");
  if ((isNativePlatform||mimeType==="image/png") && navigator.share) {
    const file = new File([content], filename, {type: mimeType.split(";")[0]});
    if (navigator.canShare?.({files:[file]})) {
      await navigator.share({files:[file]});
      return;
    }
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  if (!("download" in anchor)) { URL.revokeObjectURL(url); throw Error("unsupported"); }
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shareChart() {
  const canvas = document.getElementById("chart");
  if (!canvas) return;
  try {
    const image = document.createElement("canvas");
    const scale = window.devicePixelRatio || 1;
    const offset = Math.ceil(60 * scale);
    image.width = canvas.width;
    const rows=graphRows();
    if(!rows.length)return;
    const shape=state.settings.imageShape;
    image.height = shape==="square"?image.width:shape==="wide"?Math.round(image.width*0.625):canvas.height+offset;
    const ctx = image.getContext("2d");
    const dark = state.settings.imageBackground?state.settings.imageBackground==="dark":document.body.dataset.theme==="midnight";
    ctx.fillStyle = dark ? "#151629" : "#fff";
    ctx.fillRect(0,0,image.width,image.height);
    ctx.fillStyle = ctx.strokeStyle = dark ? "#fff" : "#17213c";
    ctx.font = `${14 * scale}px system-ui`;
    const w=image.width,h=image.height,border=12*scale;
    if(state.settings.relativeImage){
      const list=rows.map(r=>r.wt-rows[0].wt),min=Math.min(...list),max=Math.max(...list);
      const days=daysBetween(rows[0].dt,rows.at(-1).dt);
      ctx.fillText(t("chart.change")+" · "+signedWeight(list.at(-1))+" / "+days+t("sht.days"),border,26*scale,w-border*2);
      ctx.lineWidth=3*scale;ctx.beginPath();
      rows.forEach((r,i)=>ctx.lineTo(border+daysBetween(rows[0].dt,r.dt)*(w-2*border)/(days||1),h-border-(list[i]-min)*(h-offset-border)/(max-min||1)));
      ctx.stroke();
    }else{
      if(dark!==(document.body.dataset.theme==="midnight")){
        ctx.fillStyle=dark?"#fff":"#151629";ctx.fillRect(0,offset,w,h-offset);ctx.fillStyle=dark?"#fff":"#17213c";
      }
      const factor=Math.min(w/canvas.width,(h-offset)/canvas.height);
      ctx.drawImage(canvas,(w-canvas.width*factor)/2,offset+(h-offset-canvas.height*factor)/2,canvas.width*factor,canvas.height*factor);
      ctx.fillText(t("section.chart")+" (kg) · "+rows[0].dt+" – "+rows.at(-1).dt,border,22*scale,w-border*2);
      ctx.fillText(app.querySelector(".chart-legend")?.innerText.replace(/\s+/g," ")||"",border,45*scale,w-border*2);
    }
    const blob = await new Promise((resolve) => image.toBlob(resolve, "image/png"));
    if (!blob) { setStatus(t("share.error"), "error"); return; }
    const preview=URL.createObjectURL(blob);
    openSheet(t("share.chart"),`<img style="width:100%" alt="${t("share.chart")}" src="${preview}">`,t("share.chart"),()=>{
      downloadFile(blob,"weight-chart.png","image/png").catch(e=>{if(e.name!=="AbortError")setStatus(t("share.error"),"error");});
    });
    const sheet=document.querySelector("dialog.record-sheet");
    const watcher=new MutationObserver(()=>{if(!sheet.isConnected){URL.revokeObjectURL(preview);watcher.disconnect();}});
    watcher.observe(document.body,{childList:true});
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(t("share.error"), "error");
  }
}

function spawnConfetti() {
  const container = document.getElementById("confettiContainer");
  if (!container) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#ff0000", "#ff9a00", "#d0de21", "#4fdc4a", "#3fdad8", "#2f6bec", "#8b45db", "#ec4899"];
  const shapes = ["circle", "square", "star"];
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 80; i++) {
    const el = document.createElement("div");
    el.className = "confetti";
    const shape = shapes[Math.floor(Math.random() * shapes.length)];
    const size = 6 + Math.random() * 10;
    el.style.left = `${Math.random() * 100}%`;
    el.style.top = `${-10 + Math.random() * 20}%`;
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    el.style.setProperty("--confetti-delay", `${Math.random() * 1.2}s`);
    el.style.setProperty("--confetti-duration", `${1.5 + Math.random() * 2}s`);
    if (shape === "circle") el.style.borderRadius = "50%";
    else if (shape === "star") {
      el.style.borderRadius = "2px";
      el.style.transform = `rotate(${Math.random() * 360}deg)`;
    }
    el.style.opacity = `${0.7 + Math.random() * 0.3}`;
    fragment.appendChild(el);
  }
  container.appendChild(fragment);
  // Clean up confetti after animation completes
  setTimeout(() => { container.innerHTML = ""; }, 4000);
}

async function exportData(password) {
  if (sampleReadonly()) return;
  const payload = backupPayload(state,app.querySelector("#backupMode").value);
  const protect=typeof password==="string";
  try {
    const content=protect?JSON.stringify(await protectBackup(payload,password)):JSON.stringify(payload,null,2);
    if(new Blob([content]).size>16*1024*1024)return setStatus(lang("復元できるサイズを超えます。履歴から分割保存してください。","File exceeds restore limit. Export subsets from history."),"error");
    await downloadFile(content, `weight-rainbow-${todayLocal()}${protect?"-protected":""}.json`, "application/json");
    if(!updateTransfer({at:todayLocal(),dates:payload.records.map(r=>r.dt)}))return setStatus(lang("書き出しを開始しましたが日付を保存できませんでした。","Export started. Could not save date."),"error");
    setStatus(t("status.exported"));
  } catch (error) {
    if (error.name !== "AbortError") setStatus(t("export.error"), "error");
  }
}

async function resetData(all = false) {
  if (sampleReadonly()) return;
  const msg = state.records.length
    ? `${t("confirm.reset")}\n\n(${recordCount(state.records.length)})`
    : t("confirm.reset");
  if (all === true) {
    if (!window.confirm(lang("記録、プロフィール、目標、通知、設定をすべて消去します。元に戻せません。","Erase all records, profile, goals, reminders and settings? This cannot be undone."))) return;
    if (blocked || conflict || savingReminder) return setStatus(t("status.storageError"), "error");
    try {
      stopCapture();
      if (isNativePlatform) {await queueReminder(false);await LocalNotifications.cancel({notifications:[{id:90500}]});}
      if (!persist({records:[],draft:{},transfer:{},profile:createDefaultProfile(),settings:createDefaultSettings()}, ["records","draft","transfer","profile","settings"])) {
        if (isNativePlatform && state.settings.reminderEnabled) await queueReminder(true, state.settings.reminderTime, state.settings.skipRecorded, true);
        return setStatus(t("status.storageError"), "error");
      }
      localStorage.removeItem(STORAGE_KEYS.firstLaunchDone);
      location.reload();
    } catch { setStatus(t("reminder.failed"), "error"); }
    return;
  }
  if (!window.confirm(msg+"\n"+lang("下書き・控え・週メモ・身長履歴・取込履歴・ごみ箱も消去します。","Drafts, local copies, weekly notes, height and import history and trash will also be cleared."))) return;
  stopCapture();

  const retained={...state.settings};
  for(const key of ["weekNotes","heights","events7","filePresets","columnPreset","goalHistory","goalSteps"])delete retained[key];
  if (!persist({records: [],draft:{},transfer:{},settings:retained,profile: createDefaultProfile()}, ["records","draft","transfer","profile","settings"])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  clearTimeout(undoTimer);
  lastUndoState = null;
  state = {
    ...loadState(),
    profile: createDefaultProfile(),
    settings: retained,
  };
  applyRestored(null,retained);
  importSession++;chosenDays.clear();customRange=graphFilter=compareStart=null;heatDate=weekFocus=lastSavedDay=grouping="";
  state.records = [];
  state.form = {
    weight: "",
    date: todayLocal(),
    imageName: "",
    pickerInt: 65,
    pickerDec: 0,
    bodyFat: "",
    note: "",
  };
  profileDraft = {...state.profile};
  refreshReminder();
  calendarYear = new Date().getFullYear();
  calendarMonth = new Date().getMonth();
  pageIndex = 0;
  explicitDate = false;
  quickWeight = 65.0;
  voiceTranscript = "";
  detectedWeights = [];
  imagePreviewUrl = "";
  activeEntryMode = weightSource = "manual";
  showAllRecords = false;
  showMonthlyStats = false;
  showAdvancedAnalytics = false;
  recordSearchQuery = "";
  extraFilters = {sources:[]};
  recordDateFrom = "";
  recordDateTo = "";

  setStatus(t("status.reset"));
}

function drawChart(chartRecords = graphRows()) {
  const canvas = document.getElementById("chart");
  if (!canvas) return;

  // Fix DPI scaling for retina displays
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const pixelWidth = Math.round(rect.width * dpr);
  const pixelHeight = Math.round(rect.height * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, rect.width, rect.height);

  const width = rect.width;
  const height = rect.height;
  if (width < 1 || height < 1) return;

  const cs = getComputedStyle(document.body);
  const isMidnight = document.body.dataset.theme === "midnight";

  if (!chartRecords.length) {
    context.fillStyle = cs.getPropertyValue("--muted").trim() || "#7c7f9b";
    context.textAlign = "center";
    context.font = "32px sans-serif";
    context.fillText("📊", width / 2, height / 2 - 16);
    context.font = "14px sans-serif";
    context.fillText(t("chart.empty"), width / 2, height / 2 + 16);
    return;
  }

  const weights = chartRecords.map((record) => record.wt);
  const trendForecast = state.settings.logOnly||state.settings.noForecast || grouping || state.settings.dotsOnly ? null : calcTrendForecast(chartRecords);
  const windowCount=Math.max(2,Math.min(90,parseInt(state.settings.averageWindow)||7));
  const averageVisible=!state.settings.noAverage&&!state.settings.dotsOnly&&chartRecords.length>windowCount;
  const forecastWidth = trendForecast?.forecast.length > 1 ? (width - 80) * 0.24 : 0;
  if (forecastWidth) weights.push(...trendForecast.forecast.map(p => p.weight));
  const historicalBand=priorRange(chartRecords);
  if(historicalBand)weights.push(historicalBand.low,historicalBand.high);
  const band=state.settings.logOnly?null:state.settings.band;
  if(band)weights.push(band.low,band.high);
  const bounds=state.settings.fixedAxis;
  const min = Math.min(Math.min(...weights)-1,bounds?.low??Infinity);
  const max = Math.max(Math.max(...weights)+1,bounds?.high??-Infinity);
  const range = max - min || 2;
  const padX = 40;
  const padY = 28;

  const timestamps = chartRecords.map(r => Date.parse(r.dt));
  const span = timestamps.at(-1) - timestamps[0];
  const toX = index => span ? padX + (timestamps[index] - timestamps[0]) / span * (width - padX * 2 - forecastWidth) : width / 2;
  const showLine = (name, visible) => {
    const item = app.querySelector(`[data-line="${name}"]`);
    if (item) item.style.display = visible ? "" : "none";
  };
  showLine("forecast", forecastWidth > 0);
  showLine("average", averageVisible);
  const toY = (weight) => height - padY - ((weight - min) / range) * (height - padY * 2);

  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, cs.getPropertyValue("--accent").trim() || "#ff5f6d");
  gradient.addColorStop(0.5, cs.getPropertyValue("--accent-2").trim() || "#7c3aed");
  gradient.addColorStop(1, cs.getPropertyValue("--accent-3").trim() || "#0ea5e9");

  context.save();
  if(historicalBand){
    context.fillStyle="rgba(103,108,218,.18)";
    context.fillRect(padX,toY(historicalBand.high),width-padX*2,Math.max(1,toY(historicalBand.low)-toY(historicalBand.high)));
  }
  if(band){
    context.fillStyle="rgba(22,165,119,.19)";
    context.fillRect(padX,toY(band.high),width-padX*2,toY(band.low)-toY(band.high));
  }
  if(state.settings.gridDays && span){
    context.strokeStyle=isMidnight?"#ffffff33":"#1a2f5529";
    const days=span/86400000;
    for(let i=0;i<=days;i++){
      const d=new Date(timestamps[0]+i*86400000);
      if(days<46?d.getUTCDay()!==6:d.getUTCDate()!==1||days>550&&d.getUTCMonth()!==0)continue;
      const x=padX+i/days*(width-padX*2-forecastWidth);
      context.beginPath();context.moveTo(x,padY);context.lineTo(x,height-padY);context.stroke();
    }
  }
  context.restore();
  // Grid lines
  context.strokeStyle = isMidnight ? "rgba(139,146,176,0.14)" : "rgba(120,130,180,0.18)";
  context.lineWidth = 1;
  for (let index = 0; index < 5; index += 1) {
    const y = padY + (index / 4) * (height - padY * 2);
    context.beginPath();
    context.moveTo(padX, y);
    context.lineTo(width - padX, y);
    context.stroke();

    // Y-axis labels
    const weightLabel = (max - (index / 4) * range).toFixed(1);
    context.fillStyle = cs.getPropertyValue("--muted").trim() || "#6b7280";
    context.font = "11px sans-serif";
    context.textAlign = "right";
    context.fillText(weightLabel, padX - 6, y + 4);
  }

  // BMI zone bands (if height is set)
  const bmiZones = state.settings.logOnly?null:calcBMIZoneWeights(state.profile.heightCm);
  if (bmiZones) {
    const zoneAlpha = isMidnight ? 0.12 : 0.08;
    const zones = [
      { from: min, to: Math.min(bmiZones.underMax, max), color: `rgba(59, 130, 246, ${zoneAlpha})`, label: t("bmi.under") },
      { from: Math.max(bmiZones.underMax, min), to: Math.min(bmiZones.normalMax, max), color: `rgba(16, 185, 129, ${zoneAlpha})`, label: t("bmi.normal") },
      { from: Math.max(bmiZones.normalMax, min), to: Math.min(bmiZones.overMax, max), color: `rgba(245, 158, 11, ${zoneAlpha})`, label: t("bmi.over") },
      { from: Math.max(bmiZones.overMax, min), to: max, color: `rgba(239, 68, 68, ${zoneAlpha})`, label: t("bmi.obese") },
    ];
    context.save();
    for (const zone of zones) {
      if (zone.from >= zone.to) continue;
      const y1 = toY(zone.to);
      const y2 = toY(zone.from);
      context.fillStyle = zone.color;
      context.fillRect(padX, y1, width - padX * 2, y2 - y1);
      // Zone label on right edge
      context.fillStyle = isMidnight ? "rgba(139,146,176,0.6)" : "rgba(120,130,180,0.5)";
      context.font = "9px sans-serif";
      context.textAlign = "right";
      const labelY = (y1 + y2) / 2 + 3;
      if (y2 - y1 > 14) {
        context.fillText(zone.label, width - padX - 4, labelY);
      }
    }
    context.restore();
  }

  // Line chart with smooth curves
  context.strokeStyle = gradient;
  context.lineWidth = chartRecords.length > 60 ? 1.5 : chartRecords.length > 30 ? 2 : 3;
  context.lineJoin = "round";
  context.lineCap = "round";
  if(!state.settings.dotsOnly){
    context.save();
    for(const gap of [false,true]){
      context.setLineDash(gap?[1,5]:state.settings.lineStyle==="dash"?[9,5]:[]);
      context.beginPath();
      for(let i=1;i<chartRecords.length;i++){
        if((timestamps[i]-timestamps[i-1]>(grouping==="week"?7:grouping==="month"?31:1)*86400000)!==gap)continue;
        context.moveTo(toX(i-1),toY(chartRecords[i-1].wt));
        context.lineTo(toX(i),toY(chartRecords[i].wt));
      }
      context.stroke();
    }
    context.restore();
  }

  // Data points - scale size based on record count
  const dotOuter = chartRecords.length > 60 ? 3 : chartRecords.length > 30 ? 4.5 : 6;
  const dotInner = chartRecords.length > 60 ? 2 : chartRecords.length > 30 ? 3 : 4;
  context.fillStyle = gradient;
  chartRecords.forEach((record, index) => {
    const x = toX(index);
    const y = toY(record.wt);
    // Outline (theme-aware)
    context.beginPath();
    context.arc(x, y, dotOuter, 0, Math.PI * 2);
    context.fillStyle = cs.getPropertyValue("--surface-strong").trim() || "white";
    context.fill();
    // Colored dot
    context.beginPath();
    context.arc(x, y, dotInner, 0, Math.PI * 2);
    context.fillStyle = gradient;
    context.fill();
  });

  if(state.settings.annotate){
    context.save();
    context.fillStyle=cs.getPropertyValue("--ink");context.font="11px system-ui";
    const values=chartRecords.map(r=>r.wt),low=values.indexOf(Math.min(...values)),high=values.indexOf(Math.max(...values));
    chartRecords.forEach((r,i)=>{
      if(i===high||i===low||r.note)context.fillText((r.note?"✎ ":"")+(i===high||i===low?r.wt:""),toX(i),toY(r.wt)-10);
    });
    context.restore();
  }
  // Only plot complete windows.
  if (averageVisible) {
    const movingAvg = [];
    for (let i = 0; i < chartRecords.length; i++) {
      const windowSize = Math.min(windowCount, i + 1);
      let sum = 0;
      for (let j = i - windowSize + 1; j <= i; j++) sum += chartRecords[j].wt;
      movingAvg.push(sum / windowSize);
    }
    context.save();
    context.setLineDash([4, 4]);
    context.strokeStyle = cs.getPropertyValue("--accent-3").trim() || "#0ea5e9";
    context.lineWidth = 1.5;
    context.globalAlpha = 0.6;
    context.beginPath();
    movingAvg.forEach((avg, i) => {
      if (i < windowCount-1) return;
      const x = toX(i);
      const y = toY(avg);
      if (i === windowCount-1) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
    context.restore();
  }

  // Goal weight line
  const goalWeight = validateWeight(state.settings.goalWeight).weight;
  const goalVisible = !state.settings.logOnly && !state.settings.noLineGoal && !state.settings.dotsOnly && Number.isFinite(goalWeight) && goalWeight >= min && goalWeight <= max;
  showLine("goal", goalVisible);
  if (goalVisible) {
    const goalY = toY(goalWeight);
    context.save();
    context.setLineDash([8, 6]);
    context.strokeStyle = cs.getPropertyValue("--ok").trim() || "#10b981";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(padX, goalY);
    context.lineTo(width - padX, goalY);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = cs.getPropertyValue("--ok").trim() || "#10b981";
    context.font = "bold 11px sans-serif";
    context.textAlign = "left";
    context.fillText(`${t("goal.title")} ${goalWeight.toFixed(1)}`, padX + 4, goalY - 6);
    context.restore();
  }

  // Trend forecast line
  if (trendForecast && trendForecast.forecast.length >= 2) {
    context.save();
    context.setLineDash([3, 5]);
    context.strokeStyle = cs.getPropertyValue("--accent-2").trim() || "#ff9a00";
    context.lineWidth = 1.5;
    context.globalAlpha = 0.5;
    context.beginPath();
    const lastX = toX(chartRecords.length - 1);
    const lastY = toY(chartRecords[chartRecords.length - 1].wt);
    context.moveTo(lastX, lastY);
    const totalDays = trendForecast.forecast[trendForecast.forecast.length - 1].dayOffset;
    const pxPerDay = totalDays > 0 ? (width - padX - lastX) * 0.8 / totalDays : 0;
    for (const pt of trendForecast.forecast) {
      if (pt.dayOffset === 0) continue;
      const fx = lastX + pt.dayOffset * pxPerDay;
      const fy = toY(Math.max(min, Math.min(max, pt.weight)));
      if (fx > width - padX) break;
      context.lineTo(fx, fy);
    }
    context.stroke();
    // Label
    const lastPt = trendForecast.forecast[Math.min(trendForecast.forecast.length - 1, 7)];
    if (lastPt) {
      const labelX = Math.min(lastX + lastPt.dayOffset * pxPerDay, width - padX - 40);
      const labelY = toY(Math.max(min, Math.min(max, lastPt.weight)));
      context.setLineDash([]);
      context.globalAlpha = 0.7;
      context.fillStyle = cs.getPropertyValue("--accent-2").trim() || "#ff9a00";
      context.font = "9px sans-serif";
      context.textAlign = "left";
      context.fillText(t("chart.forecast"), labelX + 4, labelY - 4);
    }
    context.restore();
  }

  // Today marker
  const todayStr = todayLocal();
  const todayIdx = chartRecords.findIndex((r) => r.dt === todayStr);
  if (todayIdx >= 0) {
    const tx = toX(todayIdx);
    context.save();
    context.setLineDash([2, 3]);
    context.strokeStyle = cs.getPropertyValue("--accent").trim() || "#ff5f6d";
    context.lineWidth = 1;
    context.globalAlpha = 0.4;
    context.beginPath();
    context.moveTo(tx, padY);
    context.lineTo(tx, height - padY);
    context.stroke();
    context.restore();
  }

  context.save();
  if(span)for(const item of state.settings.events7||[]){
    const ratio=(Date.parse(item.dt)-timestamps[0])/span;
    if(!(ratio>=0&&ratio<=1))continue;
    const x=padX+ratio*(width-padX*2-forecastWidth);
    context.fillStyle=context.strokeStyle=isMidnight?"white":"#624ca7";
    context.beginPath();context.moveTo(x,padY);context.lineTo(x,height-padY);context.stroke();
    context.textAlign="center";context.fillText(item.name,Math.min(width-44,Math.max(44,x)),16,84);
  }
  const alpha=+state.settings.smooth7;
  if(alpha>0&&alpha<1&&!state.settings.dotsOnly){
    let previous=chartRecords[0].wt;
    context.strokeStyle=isMidnight?"white":"#624ca7";context.lineWidth=2;context.beginPath();
    chartRecords.forEach((r,i)=>{previous+=alpha*(r.wt-previous);context.lineTo(toX(i),toY(previous));});context.stroke();
  }
  context.restore();
  if(state.settings.highlightMatches&&!grouping){
    const dates=new Set(matchingRecords().map(r=>r.dt));
    context.save();context.strokeStyle=isMidnight?"white":"#12255f";context.lineWidth=2;
    chartRecords.forEach((r,i)=>{if(dates.has(r.dt)){context.beginPath();context.arc(toX(i),toY(r.wt),7,0,Math.PI*2);context.stroke();}});
    context.restore();
  }
  // X-axis labels
  context.fillStyle = cs.getPropertyValue("--muted").trim() || "#6b7280";
  context.font = "12px sans-serif";
  context.textAlign = "center";
  [0, Math.floor((chartRecords.length - 1) / 2), chartRecords.length - 1]
    .filter((value, index, array) => array.indexOf(value) === index)
    .forEach((index) => {
      const record = chartRecords[index];
      const showYear = chartRecords[0].dt.slice(0,4) !== chartRecords.at(-1).dt.slice(0,4);
      if (index && index !== chartRecords.length - 1 && Math.min(toX(index)-toX(0),toX(chartRecords.length-1)-toX(index)) < (showYear ? 76 : 48)) return;
      context.fillText(showYear ? record.dt : record.dt.slice(5), toX(index), height - 8);
    });

  // Touch/click/hover tooltip - store handlers to avoid listener leak
  if (canvas._chartClickHandler) {
    canvas.removeEventListener("click", canvas._chartClickHandler);
  }
  if (canvas._chartMoveHandler) {
    canvas.removeEventListener("mousemove", canvas._chartMoveHandler);
  }
  if (canvas._chartLeaveHandler) {
    canvas.removeEventListener("mouseleave", canvas._chartLeaveHandler);
  }
  const tip = document.getElementById("chartTooltip");
  let selected = chartRecords.length - 1;
  const mark = document.createElement("span");
  mark.style.cssText = "position:absolute;border:3px solid var(--accent);background:white;width:13px;height:13px;transform:translate(-50%,-50%);border-radius:50%;pointer-events:none";
  canvas.parentElement.style.position = "relative";
  canvas.parentElement.querySelector("[data-point]")?.remove();
  mark.dataset.point = "";
  canvas.after(mark);
  const hide = () => { mark.hidden = true; tip.style.display = "none"; };
  hide();
  const show = i => {
    clearTimeout(canvas._tooltipTimer);
    selected = Math.max(0,Math.min(chartRecords.length-1,i));
    const r = chartRecords[selected];
    const edit=app.querySelector("#editPoint");
    if(edit){
      edit.hidden=false;edit.dataset.date=r.dt;
      edit.textContent=r.dt+" · "+t("records.edit");
    }
    mark.hidden = false;
    mark.style.left = (canvas.offsetLeft + toX(selected)) + "px";
    mark.style.top = (canvas.offsetTop + toY(r.wt)) + "px";
    tip.textContent = `${r.count?r.start+" – "+r.dt+" ("+r.count+")":r.dt} · ${r.wt}kg${r.bmi ? ` · BMI ${r.bmi}` : ""}${r.bf ? ` · ${t("bodyFat.label")} ${r.bf}%` : ""}${r.note ? " · " + Array.from(r.note).slice(0,42).join("") + (Array.from(r.note).length > 42 ? "…" : "") : ""}`;
    const base=compareStart||(state.settings.percentage?chartRecords[0]:null);
    if(base){
      const change=r.wt-base.wt;
      tip.textContent+=" · "+base.dt+" → "+r.dt+" · "+daysBetween(base.dt,r.dt)+t("sht.days")+" · "+(state.settings.percentage?(100*change/base.wt).toFixed(2)+"%":signedWeight(change));
    }
    tip.style.display = "block";
  };
  canvas.onkeydown = event => {
    const keys = {ArrowLeft:selected-1,ArrowRight:selected+1,Home:0,End:chartRecords.length-1};
    if (event.key === "Escape") return hide();
    if (!Object.prototype.hasOwnProperty.call(keys,event.key)) return;
    event.preventDefault();
    show(keys[event.key]);
  };
  canvas.onblur = hide;
  const showTooltipForEvent = e => {
    const point = e.touches?.[0] || e, box = canvas.getBoundingClientRect();
    const cx = point.clientX - box.left;
    const cy = point.clientY - box.top;
    let left = 0, right = timestamps.length - 1;
    while (left < right) {
      const mid = (left + right) >> 1;
      if (toX(mid) < cx-30) left = mid + 1;
      else right = mid;
    }
    let nearest = -1, distance = 30;
    for (let i=left; i<timestamps.length && toX(i)<=cx+30; i++) {
      const d = Math.hypot(toX(i)-cx,toY(chartRecords[i].wt)-cy);
      if (d <= distance) { nearest = i; distance = d; }
    }
    if (nearest >= 0) show(nearest);
    else hide();
  };
  canvas._chartClickHandler = (e) => {
    showTooltipForEvent(e);
    canvas._tooltipTimer = setTimeout(hide,3000);
  };
  canvas._chartMoveHandler = showTooltipForEvent;
  canvas._chartLeaveHandler = hide;
  canvas.addEventListener("click", canvas._chartClickHandler);
  canvas.addEventListener("mousemove", canvas._chartMoveHandler);
  canvas.addEventListener("mouseleave", canvas._chartLeaveHandler);
  if (canvas._chartTouchHandler) canvas.removeEventListener("touchmove", canvas._chartTouchHandler);
  canvas._chartTouchHandler = showTooltipForEvent;
  canvas.addEventListener("touchmove",showTooltipForEvent,{passive:true});
  canvas.ontouchend = () => { canvas._tooltipTimer = setTimeout(hide,2000); };
}

function signedWeight(weight) {
  const value=Math.round(weight*100)/100;
  return `${value > 0 ? "+" : ""}${value.toFixed(Number.isInteger(value*10)?1:2)}kg`;
}

function escapeAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}


function saveGoal() {
  goalDraft=app.querySelector("#goalWeight").value;
  storeGoal();
}

function queueReminder(enabled, time, skipRecorded, background = false, prefs=state.settings) {
  if (sampleMode) return Promise.resolve(); // Reminders depend on real entries only.
  const run = async () => {
    const ids = await configureReminder(LocalNotifications, enabled, time, prefs.neutralReminder?lang("お知らせ","Reminder"):t("app.title"), prefs.neutralReminder?lang("今日の記録を確認しましょう","Check today's entry"):t("reminder.body"), {
    snoozeAt:prefs.snoozeAt,snoozeDay:prefs.snoozeDay,retryTime:prefs.retryTime,fixedOffset:prefs.fixedOffset,soundOn:prefs.soundOn,
    reminderDays:prefs.reminderDays,weekendTime:prefs.weekendTime,pauseThrough:prefs.pauseThrough,
    skipRecorded, background, recorded: state.records.some(r => r.dt === todayLocal()),
    });
    if (ids) await verifyReminders(LocalNotifications,enabled,skipRecorded,ids);
  };
  reminderQueue = reminderQueue.then(run, run);
  return reminderQueue;
}

async function checkReminderPermission() {
  const settings = state.settings;
  if (sampleMode || !settings.reminderEnabled || savingReminder || blocked || conflict) return;
  try {
    const granted = isNativePlatform
      ? (await LocalNotifications.checkPermissions()).display === "granted"
      : "Notification" in window && Notification.permission === "granted";
    if (state.settings !== settings || savingReminder) return;
    if (granted) {
      if (isNativePlatform) {
        await reminderQueue.catch(() => {});
        if (state.settings !== settings || savingReminder) return;
        await verifyReminders(LocalNotifications,true,usesSlots(settings));
      }
      return;
    }
    const updated = {...settings, reminderEnabled: false};
    if (!persist({settings:updated}, ["settings"])) return setStatus(t("status.storageError"), "error");
    state.settings = updated;
    reminderDraft.reminderEnabled = false;
    initReminder();
    if (isNativePlatform) await queueReminder(false);
    setStatus(t("status.permissionDenied"), "error");
  } catch { setStatus(t("reminder.failed"), "error"); }
}

function refreshReminder() {
  if (!blocked && !conflict && !savingReminder && isNativePlatform && state.settings.reminderEnabled && usesSlots(state.settings))
    queueReminder(true, state.settings.reminderTime, state.settings.skipRecorded, true).catch(() => setStatus(t("reminder.failed"), "error"));
}

async function restoreReminder() {
  const {reminderEnabled,reminderTime,skipRecorded} = state.settings;
  try {
    await queueReminder(reminderEnabled,reminderTime,skipRecorded);
  } catch { throw Error("rollback"); }
}

async function saveReminder() {
  if (sampleReadonly()) return;
  if (savingReminder) return;
  if (reminderDraft.reminderEnabled && !reminderDraft.reminderTime)
    return setStatus(lang("通知時刻を入力してください。","Choose a reminder time."), "error");
  const reminderDays=Array.from(app.querySelectorAll("[data-weekday]:checked"),e=>+e.dataset.weekday);
  if(reminderDraft.reminderEnabled&&!reminderDays.length)return setStatus(lang("曜日を選んでください","Select at least one day"),"error");
  const retryTime=app.querySelector("#retryTime")?.value||"";
  if(reminderDraft.reminderEnabled&&retryTime&&(retryTime<=reminderDraft.reminderTime||retryTime<=app.querySelector("#weekendTime").value))return setStatus(lang("予備通知は通常通知より後に設定してください。","Choose a fallback after the normal reminder."),"error");
  const schedule={snoozeAt:null,snoozeDay:null,retryTime,soundOn:!!app.querySelector("#soundOn")?.checked,fixedOffset:app.querySelector("#fixedOffset")?.checked?new Date().getTimezoneOffset():null,reminderDays,weekendTime:app.querySelector("#weekendTime").value,pauseThrough:app.querySelector("#pauseThrough").value,neutralReminder:app.querySelector("#neutralReminder").checked};
  savingReminder = true;
  const button = app.querySelector('[data-action="save-reminder"]');
  if (button) button.disabled = true;
  const controls = app.querySelectorAll("#skipRecorded, #reminderEnabled, #reminderTime");
  controls.forEach(field => field.disabled = true);
  const enabled = reminderDraft.reminderEnabled;
  const time = reminderDraft.reminderTime || "21:00";
  const skipRecorded = Boolean(reminderDraft.skipRecorded);
  try {
    if (isNativePlatform) {
      try {
        await queueReminder(enabled, time, skipRecorded,false,schedule);
      } catch (error) {
        if (error.message !== "denied") await restoreReminder();
        throw error;
      }
    } else if (enabled) {
      if (!("Notification" in window)) throw new Error("unsupported");
      const permission = Notification.permission === "default"
        ? await Notification.requestPermission() : Notification.permission;
      if (permission !== "granted") throw new Error("denied");
    }
    const settings = {...state.settings,...schedule, reminderEnabled: enabled, reminderTime: time, skipRecorded};
    if (!persist({settings}, ["settings"])) {
      if (isNativePlatform) await restoreReminder();
      setStatus(t("status.storageError"), "error");
      return;
    }
    state.settings = settings;
    reminderDraft = {...settings};
    initReminder();
    setStatus(t("reminder.saved"));
  } catch (error) {
    reminderDraft = {...state.settings};
    setStatus(error.message === "rollback" ? lang("元の通知予約を復元できません。時刻を確認して再保存してください。","Could not restore reminders. Check the time and save again.")
      : error.message === "unsupported" ? lang("このブラウザは通知に対応していません。","Notifications are unavailable in this browser.")
      : error.message === "denied" ? t("status.permissionDenied") : t("reminder.failed"), "error");
  } finally {
    savingReminder = false;
    if (activeTab === "settings") render();
  }
}

function initReminder() {
  if (isNativePlatform) return refreshReminder();
  if (reminderTimer) {
    clearInterval(reminderTimer);
    reminderTimer = null;
  }

  if (!state.settings.reminderEnabled || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;


  let previous = new Date();
  previous.setSeconds(0, 0);
  reminderTimer = setInterval(() => {
    const now = new Date();
    const todayStr = todayLocal();
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const prefs=state.settings,weekday=now.getDay();
    if((prefs.pauseThrough&&todayStr<=prefs.pauseThrough)||(prefs.reminderDays&&!prefs.reminderDays.includes(weekday)))return;
    const targetTime = ((weekday===0||weekday===6)&&prefs.weekendTime)||prefs.reminderTime||"21:00";

    const target = new Date(todayStr + "T" + targetTime);
    const due = (previous <= target && now >= target) || currentTime === targetTime;
    previous = now;
    if (due && reminderNotified !== todayStr && Notification.permission === "granted") {
      reminderNotified = todayStr;
      const hasRecordToday = state.records.some((r) => r.dt === todayStr);
      if (!hasRecordToday) {
        new Notification(prefs.neutralReminder?lang("お知らせ","Reminder"):t("app.title"), {
          body: prefs.neutralReminder?lang("今日の記録を確認しましょう","Check today’s entry"):t("reminder.body"),
          icon: "./assets/icon.svg",
        });
      }
    }
  }, 15000); // Check every 15 seconds for reliability
}

// Photo zoom
function handlePhotoZoom() {
  if (!imagePreviewUrl) return;
  const ov = document.createElement("div");
  ov.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;cursor:zoom-out";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-label", t("photo.zoomHint"));
  const im = document.createElement("img");
  im.src = imagePreviewUrl;
  im.alt = t("entry.photoPreview");
  im.style.cssText = "max-width:95vw;max-height:95vh;object-fit:contain;border-radius:12px";
  ov.appendChild(im);
  ov.tabIndex = -1;
  const dismiss = () => { ov.remove(); document.removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape") dismiss(); };
  ov.addEventListener("click", dismiss);
  document.addEventListener("keydown", onKey);
  document.body.appendChild(ov);
  ov.focus();
}


let resizeTimer;
window.addEventListener("resize", () => {
  if (activeTab !== "graph") return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (activeTab === "graph") drawChart(); }, 150);
});
window.addEventListener("beforeunload", () => {
  stopCapture();
  if (reminderTimer) clearInterval(reminderTimer);
});
window.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    saveRecordFromPicker();
  }

  if (event.key === "Escape" && voiceActive) {
    event.preventDefault();
    void toggleVoiceInput();
  }

  if (event.key === "Escape" && rainbowVisible) {
    rainbowVisible = false;
    document.getElementById("rainbowOverlay")?.remove();
  }

  // Ctrl/Cmd+K to focus search
  if ((event.metaKey || event.ctrlKey) && event.key === "k") {
    event.preventDefault();
    const searchInput = document.getElementById("recordSearch");
    if (searchInput) {
      searchInput.focus();
      searchInput.select();
    }
  }
});

function optionSave(changes, redraw = true) {
  const settings = { ...state.settings, ...changes };
  if (!persist({ settings })) {
    setStatus(t("status.storageError"), "error");
    return false;
  }
  state.settings = settings;
  Object.assign(settingsDraft, changes);
  if (redraw) render();
  return true;
}
function choice7(key, ja, en, options) {
  const selected = state.settings[key] ?? options[0][0];
  return `<label>${lang(ja, en)}<select data-pref="${key}">${options
    .map(([k, j, e]) => renderOption(k, selected, lang(j, e)))
    .join("")}</select></label>`;
}
function flag(key, ja, en) {
  return `<label class="toggle7"><input type="checkbox" data-pref="${key}" ${
    state.settings[key] ? "checked" : ""
  }>${lang(ja, en)}</label>`;
}
function cmd(key, ja, en) {
  return `<button type="button" class="chip" data-do="${key}">${lang(ja, en)}</button>`;
}
function displayOptions() {
  const s = state.settings;
  return `<section class="panel options7"><h2>${lang("表示と入力", "Display and entry")}</h2>
  ${choice7(
    "displayUnit",
    "最新値・履歴・集計の体重（入力・差分・軸はkg）",
    "Latest, history and summary weights (entry, changes and axes use kg)",
    [
      ["kg", "kg", "kg"],
      ["lb", "lb", "lb"],
    ]
  )}
  ${choice7("fontScale", "文字サイズ", "Text size", [
    ["100", "標準", "Default"],
    ["115", "大", "Large"],
    ["130", "特大", "Larger"],
  ])}
  ${choice7("fieldFirst", "先頭に置く項目", "First entry field", [
    ["", "体重", "Weight"],
    ["date", "日付と体脂肪", "Date and body fat"],
    ["note", "メモ", "Note"],
  ])}
  ${choice7("dateLocale", "履歴の日付と曜日", "History date and weekday", [
    ["", "標準", "Default"],
    ["ja-JP", "日本", "Japan"],
    ["en-US", "米国", "US"],
    ["en-GB", "英国", "UK"],
  ])}
  ${choice7("startTab", "起動画面", "Open on", [
    ["input", "入力", "Entry"],
    ["calendar", "カレンダー", "Calendar"],
    ["graph", "グラフ", "Graph"],
    ["records", "履歴", "History"],
    ["settings", "設定", "Settings"],
  ])}
  ${choice7("speechLocale", "音声認識の言語", "Speech language", [
    ["", "画面と同じ", "Use app language"],
    ["ja-JP", "日本語", "Japanese"],
    ["en-US", "英語", "English"],
  ])}
  ${choice7("startMode", "入力方法", "Entry method", [
    ["manual", "手入力", "Manual"],
    ["photo", "写真", "Photo"],
    ["voice", "音声", "Voice"],
  ])}
  ${choice7(
    "step",
    "増減幅（kg）",
    "Step (kg)",
    ["0.1", "0.05", "0.2", "0.25", "0.5"].map((n) => [n, n, n])
  )}
  ${choice7("weeklyTarget", "毎週の記録目標（月曜始まり）", "Weekly goal (Monday start)", [
    ["0", "設定なし", "Off"],
    ...Array.from({ length: 7 }, (_, i) => [String(i + 1), i + 1 + "日", i + 1 + " days"]),
  ])}
  ${releaseNotes(false)}${cmd("previewTheme", "テーマを試す", "Preview theme")}
  ${flag(
    "logOnly",
    "記録専用モード（評価・目標・予測を非表示）",
    "Log only: hide evaluations, goals and forecasts"
  )}
  ${flag("contrast", "高コントラスト", "High contrast")}
  ${flag("hideFat", "体脂肪率の入力欄を隠す", "Hide body fat input")}
  ${flag("quiet", "励ましと達成演出をオフ（継続日数のみ）", "Disable encouragement and celebrations, keep streak")}
  ${flag("silent", "振動をオフ", "Disable vibration")}
  ${flag("noForecast", "予測を隠す", "Hide forecasts")}
  ${flag("ring", "ホームの目標をリングで表示", "Goal ring on home")}
  ${flag("noGoal", "ホームで目標を隠す", "Hide goal on home")}
  ${flag("compact", "履歴をコンパクトに表示", "Compact history")}
  ${flag("colorSource", "入力方法ごとに履歴を色分け", "Color history by source")}
  ${flag("noFilename", "今後は写真名を保存しない", "Do not save new photo filenames")}
  ${flag("weekGroups", "履歴をページ内で週ごとにまとめる", "Group each history page by week")}
  ${flag("chain", "過去分の保存後に翌日へ移動", "Advance one day after saving past entries")}
  ${flag("stickySave", "保存ボタンを下部に固定", "Sticky save button")}
  ${flag("simpleHome", "ホームを記録済み表示だけにする", "Show only completion on home")}
  ${flag("hideNumbers", "表示を覆う（タップで解除）", "Cover screen until tapped")}
  <label>${lang(
    "自分のタグ（空白区切り）",
    "Custom tags, separated by spaces"
  )}<input id="customTags" maxlength="150" value="${escapeAttr(s.customTags)}"></label>
  <label>${lang(
    "定型メモ（1行に1件）",
    "Note templates, one per line"
  )}<textarea id="templates" maxlength="600">${escapeAttr(s.templates)}</textarea></label>
  <label>${lang(
    "体重計の名前（1行1台）",
    "Scale names (one per line)"
  )}<textarea id="scales" maxlength="300">${escapeAttr(s.scales)}</textarea></label>
  ${cmd("templates", "タグ・体重計・定型メモを保存", "Save tags, scales and templates")}
  ${cmd("tagPrefs", "タグの表示・順序", "Tag labels and order")}</section>
  <section class="panel options7"><h2>${lang("ヘルプと管理", "Help and data")}</h2>
  <input type="search" id="helpQuery" aria-label="${lang("ヘルプ検索", "Search help")}" placeholder="${lang(
    "ヘルプを検索",
    "Search help"
  )}">
  ${[
    [
      "通知",
      "Reminders",
      "設定の通知で時刻と曜日を選び、通知を保存します。端末の許可を確認してください。",
      "Set a time and days in Settings, save reminders and check device permissions.",
    ],
    [
      "手入力",
      "Manual entry",
      "日付と体重を入力し、保存してから履歴で確認します。身長・名前・年齢・写真は任意です。",
      "Only date and weight are needed. Height, name, age and photos are optional.",
    ],
    [
      "機種変更・バックアップ",
      "Move devices and back up",
      "記録はこの端末のアプリ内に保存されます。設定から全記録のJSONを書き出し、ファイルを新端末へ移して取り込みます。件数・期間・重複を確認し、移行先で記録を確認するまで旧端末を消去しないでください。通知は再設定が必要です。",
      "Records stay on this device. Export all data as JSON, transfer the file, import and compare counts, dates and duplicates before erasing the old device. Set up reminders again.",
    ],
    [
      "データの管理",
      "Data controls",
      "記録・下書き・控えは端末内です。書き出したファイルは保存先で別に管理してください。共有先は共有時に選択します。音声入力は端末の音声認識サービスを使います。",
      "Entries, drafts and local copies stay here. Manage exported files separately at the destination. Choose recipients when sharing. Speech input uses the device speech service.",
    ],
    [
      "履歴・削除",
      "History and deletion",
      "詳細条件で絞り込み、編集で日付やメモを変更できます。削除後の取り消しは8秒間です。",
      "Filter records and edit dates or notes. Undo is available for eight seconds after deletion.",
    ],
    [
      "写真・音声",
      "Photo and voice",
      "撮影時のみカメラを使い、音声入力にはマイクと音声認識の許可が必要です。表示値を確認して保存してください。",
      "Camera is needed only to take pictures. Speech requires microphone and recognition permission. Verify values before saving.",
    ],
    [
      "グラフ",
      "Chart",
      "期間を選択するとその期間の集計が変わります。点をタップすると詳細が出ます。",
      "Select a date range to recalculate chart statistics. Tap a point for details.",
    ],
  ]
    .map(([a, b, c, d]) => `<details data-help><summary>${lang(a, b)}</summary><p>${lang(c, d)}</p></details>`)
    .join("")}
  ${cmd("demo", "サンプルで試す", "Try sample records")}
  ${cmd("diagnostics", "個人情報を含まない動作情報", "View anonymous diagnostics")}
  ${cmd("height7", "身長の変更日を管理", "Height history")}
  ${cmd("eraseProfile", "プロフィールのみ消去", "Clear profile only")}
  ${cmd("defaults", "表示・入力設定を初期化", "Reset display and entry preferences")}</section>`;
}
function entryExtras() {
  const s = state.settings,
    recent = state.records.slice(-10).reverse();
  const notes = [
    ...new Set([...String(s.templates || "").split("\n"), ...recent.map((r) => r.note)].filter(Boolean)),
  ];
  const count = state.records.filter((r) => r.dt >= monday(todayLocal()) && r.dt <= todayLocal()).length;
  return `${
    +s.weeklyTarget
      ? `<p>${lang("今週の記録", "This week")} · ${count} / ${s.weeklyTarget} (${Math.round(
          (count / s.weeklyTarget) * 100
        )}%)</p>`
      : ""
  }
  <details class="options7"><summary>${lang(
    "最近の記録・下書き・定型メモ",
    "Recent entries, draft and templates"
  )}</summary>
  ${recent.length ? cmd("delta7", "前回からの増減を入力", "Enter change from latest") : ""}
  ${cmd("draft", "下書きを端末に保存", "Save draft on device")}
  ${state.records.some((r) => r.dt === state.form.date) ? cmd("append", "メモだけ追記", "Append note only") : ""}
  ${
    state.draft?.date
      ? cmd("resume", "再開", "Resume") +
        cmd("discard", "破棄", "Discard") +
        `<p>${escapeAttr(state.draft.date)} · ${escapeAttr(state.draft.weight)}kg · ${escapeAttr(
          state.draft.note
        )}</p>`
      : ""
  }
  ${recent
    .map((r) => `<button type="button" class="chip" data-use-wt="${r.wt}">${r.dt} · ${r.wt}kg</button>`)
    .join("")}
  ${notes
    .map((n) => `<button type="button" class="chip" data-use-note="${escapeAttr(n)}">${escapeAttr(n)}</button>`)
    .join("")}
  </details>`;
}
function saveDraft(value) {
  if (!persist({ draft: value }, ["draft"])) return setStatus(t("status.storageError"), "error");
  state.draft = value;
  render();
}
function useWeight(w) {
  if (!validateWeight(w).valid) return;
  Object.assign(state.form, pickerValue(w), { weight: String(w) });
  weightSource = "manual";
  quickWeight = w;
  render();
}
function showHistoryDay(dt) {
  showHistoryRange(dt, dt);
}
function showHistoryRange(from, to, readings = "") {
  activeTab = "records";
  pageIndex = 0;
  extraFilters = readings ? { sources: [], readings } : { sources: [] };
  recordSearchQuery = "";
  recordDateFrom = from;
  recordDateTo = to;
  render();
  // A shortcut should show the filtered records first. The active filter is in the summary.
  const advanced = app.querySelector("#advanced");
  if (readings && advanced) advanced.open = false;
  window.scrollTo(0, 0);
}
function bindOptions() {
  const s = state.settings;
  app.querySelectorAll(".tab-settings [data-pref], .tab-calendar [data-pref]").forEach(
    (el) =>
      (el.onchange = () => {
        const key = el.dataset.pref;
        optionSave({ [key]: el.type === "checkbox" ? el.checked : el.value });
      })
  );
  app.querySelectorAll("[data-recover]").forEach(
    (el) =>
      (el.onclick = () => {
        const index = +el.dataset.recover,
          item = state.transfer.trash[index];
        if (!item || item.expires <= todayLocal() || !inspectHistory([item.row]).records.length)
          return setStatus(t("import.invalid"), "error");
        const existing = state.records.find((r) => r.dt === item.row.dt);
        if (existing && !confirm(detailsText(existing) + "\n→ " + detailsText(item.row))) return;
        const transfer = { ...state.transfer, trash: state.transfer.trash.filter((_, i) => i !== index) };
        if (commitRecords(upsertRecord(state.records, item.row), null, null, transfer))
          showUndoSnackbar(t("records.updated"));
      })
  );
  const scale7 = app.querySelector("#scale7");
  if (scale7) scale7.onchange = () => (state.form.scale = scale7.value);
  const measured = app.querySelector("#measured7");
  if (measured) measured.oninput = () => (state.form.measured = measured.value);
  const tagField = app.querySelector("#tags7");
  if (tagField)
    tagField.oninput = () => {
      state.form.tags = tagField.value;
    };
  const query = app.querySelector("#helpQuery");
  if (query)
    query.oninput = () =>
      app.querySelectorAll("[data-help]").forEach((el) => {
        el.hidden = !el.textContent.toLowerCase().includes(query.value.trim().toLowerCase());
        el.open = !!query.value && !el.hidden;
      });
  app.querySelectorAll("[data-voice-wt]").forEach(
    (el) =>
      (el.onclick = () => {
        stopVoice();
        activeEntryMode = "manual";
        voiceTranscript = "";
        voiceChoices = [];
        useWeight(+el.dataset.voiceWt);
        weightSource = "voice";
      })
  );
  app.querySelectorAll("[data-use-wt]").forEach((el) => (el.onclick = () => useWeight(+el.dataset.useWt)));
  app.querySelectorAll("[data-use-note]").forEach(
    (el) =>
      (el.onclick = () => {
        const note = [state.form.note, el.dataset.useNote].filter(Boolean).join(" ");
        if (note.length > 100) return setStatus(lang("100文字を超えます", "Over 100 characters"), "error");
        state.form.note = note;
        render();
      })
  );
  app.querySelectorAll("[data-do]").forEach(
    (el) =>
      (el.onclick ??= () => {
        switch (el.dataset.do) {
          case "delta7": {
            const last = state.records.at(-1);
            openSheet(
              lang("前回からの変化", "Change since latest"),
              `<p>${last.dt} · ${last.wt}kg</p><label>± kg<input required type="number" step=".01" name="delta"></label>`,
              lang("入力欄に反映", "Use value"),
              (form) => {
                const value = Math.round((last.wt + Number(form.get("delta"))) * 100) / 100;
                if (!validateWeight(value).valid) return t("weight.range");
                if (!confirm(last.wt + "kg → " + value + "kg")) return t("camera.cancel");
                useWeight(value);
              }
            );
            return;
          }
          case "append": {
            const old = state.records.find((r) => r.dt === state.form.date);
            if (!old) return setStatus(t("records.empty"), "error");
            const note = [old.note, state.form.note.trim()].filter(Boolean).join("\n");
            if (note.length > 100 || !state.form.note.trim())
              return setStatus(
                lang("追記する内容と文字数を確認してください。", "Check note and length."),
                "error"
              );
            if (!confirm(old.dt + "\n" + note)) return;
            if (commitRecords(upsertRecord(state.records, revision(old, { ...old, note })))) {
              state.form.note = "";
              showUndoSnackbar(t("records.updated"));
            }
            return;
          }
          case "manual":
            stopCapture();
            activeEntryMode = weightSource = "manual";
            return render();
          case "log7":
            return optionSave({ logOnly: true });
          case "newGoal7":
            app.querySelector("#goalWeight").select();
            return;
          case "maintain7":
            app.querySelector("#goalMode").value = "maintain";
            app.querySelector("#goalStart").value = state.records.at(-1).dt;
            app.querySelector("#goalBase").value = "";
            goalDraft = String(s.goalWeight);
            return storeGoal();
          case "pauseGoal":
          case "resumeGoal": {
            const settings = { ...s, pausedGoal: s.goalWeight || null, goalWeight: s.pausedGoal || null };
            if (commitRecords(state.records, null, settings)) showUndoSnackbar(t("goal.saved"));
            return;
          }
          case "emptyTrash": {
            if (
              confirm(
                lang(
                  "保管中の全記録を完全消去します。元に戻せません。",
                  "Permanently delete all retained records? This cannot be undone."
                )
              )
            ) {
              if (!updateTransfer({ trash: [] })) return setStatus(t("status.storageError"), "error");
              lastUndoState = null;
              clearTimeout(undoTimer);
              setStatus(t("records.deleted"));
            }
            return;
          }
          case "previewTheme":
            return previewTheme();
          case "templates":
            return optionSave({
              scales: app.querySelector("#scales").value,
              templates: app.querySelector("#templates").value,
              customTags: app.querySelector("#customTags").value,
            });
          case "draft": {
            const { date, weight, bodyFat, note, pickerInt, pickerDec, tags, scale, measured } = state.form;
            if (!isValidISODate(date)) return setStatus(t("entry.invalidDate"), "error");
            return saveDraft({ date, weight, bodyFat, note, pickerInt, pickerDec, tags, scale, measured });
          }
          case "resume": {
            const d = state.draft;
            if (!isValidISODate(d.date) || d.date > todayLocal())
              return setStatus(t("entry.invalidDate"), "error");
            stopCapture();
            explicitDate = true;
            weightSource = activeEntryMode = "manual";
            state.form = {
              ...pickerValue(validateWeight(d.weight).weight ?? 65),
              date: d.date,
              scale: String(d.scale ?? ""),
              measured: String(d.measured ?? ""),
              tags: String(d.tags ?? ""),
              weight: String(d.weight ?? ""),
              bodyFat: String(d.bodyFat ?? ""),
              note: String(d.note ?? "").slice(0, 100),
              imageName: "",
            };
            return render();
          }
          case "discard":
            if (confirm(lang("下書きを破棄しますか？", "Discard draft?"))) saveDraft({});
            return;
          case "reveal7":
            simpleRevealed = true;
            render();
            return;
          case "uncover":
            if (!optionSave({ hideNumbers: false })) {
              state.settings.hideNumbers = false;
              render();
            }
            return;
          case "saved":
            return showHistoryDay(lastSavedDay);
          case "demo": {
            const sample = [65, 65.5, 65.2, 65, 64.8, 65.2, 65].map((wt, i) => ({
              dt: shift(todayLocal(), i - 6),
              wt,
            }));
            openSheet(
              lang("デモ・保存されません", "Demo · no data saved"),
              `<div id="demoPlot"></div><label>kg<input id="demoWt" type="range" min="60" max="70" step="0.1" value="65"></label>`,
              lang("終了", "Done"),
              () => {}
            );
            const slider = document.querySelector("#demoWt");
            slider.oninput = () => {
              sample.at(-1).wt = +slider.value;
              document.querySelector("#demoPlot").innerHTML =
                miniLine(sample, "wt", lang("例", "Example")) +
                sample.map((r) => `<p>${r.dt} · ${r.wt}kg</p>`).join("");
            };
            slider.oninput();
            return;
          }
          case "diagnostics":
            openSheet(
              lang("動作情報", "Diagnostics"),
              `<textarea id="diag7" readonly>${APP_VERSION} · ${isNativePlatform ? "iOS" : "Web"} · ${
                supportsTextDetection ? "OCR" : "No OCR"
              } · ${
                supportsSpeech ? "Speech" : "No speech"
              }</textarea><button type="button" class="chip" id="copyDiag">${lang("コピー", "Copy")}</button>`,
              lang("閉じる", "Close"),
              () => {}
            );
            document.querySelector("#copyDiag").onclick = async (e) => {
              const field = document.querySelector("#diag7"),
                button = e.currentTarget;
              try {
                await navigator.clipboard.writeText(field.value);
                button.textContent = t("sht.copied");
              } catch {
                field.focus();
                field.select();
                button.textContent = lang("選択部分をコピーしてください", "Copy selected text");
              }
            };
            return;
          case "eraseProfile":
            if (
              confirm(
                lang(
                  "記録と保存済みBMIを残し、プロフィールだけ消去しますか？",
                  "Clear profile and keep records and saved BMI?"
                )
              ) &&
              commitRecords(state.records, createDefaultProfile(), { ...state.settings, heights: [] })
            )
              showUndoSnackbar(t("profile.saved"));
            return;
          case "defaults": {
            if (
              !confirm(
                lang(
                  "記録・通知・目標を残して表示と入力の設定を戻しますか？",
                  "Reset display and input, keeping records, reminders and goals?"
                )
              )
            )
              return;
            const settings = {
              ...s,
              ...createDefaultSettings(),
              goalWeight: s.goalWeight,
              reminderTime: s.reminderTime,
              reminderEnabled: s.reminderEnabled,
              skipRecorded: s.skipRecorded,
              language: s.language,
            };
            for (const key of [
              "cards",
              "decimalSpeech",
              "tagPrefs",
              "lineStyle",
              "averageWindow",
              "percentage",
              "annotate",
              "dotsOnly",
              "gridDays",
              "highlightMatches",
              "showBand7",
              "smooth7",
              "fixedAxis",
              "noLineGoal",
              "noAverage",
              "presence",
              "calendarFat",
              "mondayFirst",
              "tagColors",
            ])
              delete settings[key];
            for (const k of [...app.querySelectorAll("[data-pref]")].map((e) => e.dataset.pref))
              delete settings[k];
            if (!persist({ settings })) return setStatus(t("status.storageError"), "error");
            applyRestored(null, settings);
            render();
            return;
          }
        }
      })
  );
}

function detailsText(r) {
  return [r.dt, r.wt + "kg", r.bf == null ? "" : r.bf + "%", r.note].filter(Boolean).join(" · ");
}
// Show both readings when a day has them, so an import can be checked before saving.
function dayText(r) {
  return readingRows([r])
    .map((row) => [row.period === "pm" ? lang("夜", "PM") : row.period === "am" ? lang("朝", "AM") : "", detailsText(row)]
      .filter(Boolean).join(" "))
    .join(" / ");
}
function historyTools() {
  return `<details class="options7" id="bulk"><summary>${lang(
    "選択・比較・一括操作",
    "Select, compare and manage"
  )} <span id="picked">${chosenDays.size}</span></summary>
    <div class="range-actions">${cmd("pickAll", "絞り込み全件", "All matches")}${cmd(
    "pickNone",
    "選択解除",
    "None"
  )}
    ${cmd("compare", "2日を比較", "Compare two dates")}${cmd("tag", "タグ追加", "Tag")}
    ${cmd("subset", "選択分JSON", "Selected JSON")}${cmd("remove", "選択分を削除", "Delete selected")}${cmd(
    "clear",
    "メモを消去",
    "Clear notes"
  )}</div>
    <p class="helper">${lang(
      "操作は絞り込みと選択の両方に一致する記録が対象です。",
      "Actions apply to selected matching rows."
    )}</p>
  </details>`;
}
function bindHistory() {
  const list = app.querySelector(".record-list");
  if (!list) return;
  list.onchange = (e) => {
    if (!e.target.dataset.choose) return;
    chosenDays[e.target.checked ? "add" : "delete"](e.target.dataset.choose);
    app.querySelector("#picked").textContent = chosenDays.size;
  };
  list.onclick = (e) => {
    const pair = e.target.closest("[data-pair]");
    if (pair) return dailyReadings(pair.dataset.pair);
    const tag = e.target.closest("[data-find-tag]");
    if (tag) {
      extraFilters.tagQuery = extraFilters.tagQuery === tag.dataset.findTag ? "" : tag.dataset.findTag;
      extraFilters.noTags = false;
      pageIndex = 0;
      render();
      return;
    }
    const detail = e.target.closest("[data-details]");
    if (detail) {
      const r = state.records.find((row) => row.dt === detail.dataset.details);
      openSheet(
        r.dt,
        `<p>${escapeAttr(detailsText(r))}</p><p>BMI ${r.bmi ?? "—"} · ${escapeAttr(
          t("entry.source." + (r.source || "manual"))
        )}</p>`,
        t("records.edit"),
        () => {
          queueMicrotask(() => editRecord(r.dt));
        }
      );
    }
    const pin = e.target.closest("[data-pin]");
    if (
      pin &&
      commitRecords(state.records.map((r) => (r.dt === pin.dataset.pin ? { ...r, pinned: !r.pinned } : r)))
    )
      showUndoSnackbar(lang("ピン留めを変更", "Pin updated"));
  };
  app.querySelector("#bulk")?.addEventListener("click", async (e) => {
    const action = e.target.dataset.do;
    if (!action) return;
    const rows = matchingRecords();
    if (["pickAll", "pickNone"].includes(action)) {
      chosenDays = new Set(action === "pickAll" ? rows.map((r) => r.dt) : []);
      app.querySelector("#picked").textContent = chosenDays.size;
      updateRecordList();
      return;
    }
    const picked = rows.filter((r) => chosenDays.has(r.dt));
    if (!picked.length) return setStatus(lang("対象の記録を選択してください。", "Select records first."), "error");
    const range = recordCount(picked.length) + " · " + picked[0].dt + " – " + picked.at(-1).dt;
    if (action === "compare") {
      if (picked.length !== 2) return setStatus(lang("2日分を選んでください", "Select two records"), "error");
      return openSheet(
        range,
        `<p>${picked.map((r) => escapeAttr(detailsText(r))).join("<br>")}</p><strong>${signedWeight(
          picked[1].wt - picked[0].wt
        )} · ${daysBetween(picked[0].dt, picked[1].dt)}${lang("日", " days")}</strong>`,
        lang("閉じる", "Close"),
        () => {}
      );
    }
    if (action === "subset") {
      if (
        !confirm(
          range +
            "\n" +
            lang("メモと写真名を含む記録を保存しますか？", "Save records including notes and filenames?")
        )
      )
        return;
      try {
        await downloadFile(
          JSON.stringify(backupPayload({ records: picked }, "records")),
          "selected.json",
          "application/json"
        );
      } catch (err) {
        if (err.name !== "AbortError") setStatus(t("export.error"), "error");
      }
      return;
    }
    if (!["tag", "remove", "clear"].includes(action)) return;
    const removing = new Set(picked.map((r) => r.dt));
    const remain = state.records.filter((r) => !removing.has(r.dt));
    openSheet(
      e.target.textContent,
      `<p>${range}</p>${
        action === "remove"
          ? `<p>${lang("残る記録", "Remaining")} · ${recordCount(remain.length)} · ${remain[0]?.dt ?? "—"} → ${
              remain.at(-1)?.dt ?? "—"
            }</p>`
          : ""
      }${
        action === "tag"
          ? `<input name="tag" required maxlength="40" placeholder="#tag" aria-label="Tag">`
          : `<p>${lang("対象の編集履歴も消えます。", "This also removes revision history for these records.")}</p>`
      }`,
      lang("確定", "Confirm"),
      (fields) => {
        const tag =
          "#" +
          String(fields.get("tag") || "")
            .trim()
            .replace(/^#/, "");
        if (action === "tag" && !/^#[^\s#]+$/u.test(tag))
          return lang("タグは1つ指定してください。", "Enter a single tag.");
        let next;
        try {
          next = bulkChange(state.records, new Set(picked.map((r) => r.dt)), action, tag);
        } catch {
          return lang("100文字を超えるため、変更していません。", "Would exceed 100 characters. Nothing changed.");
        }
        if (!(action === "remove" ? removeWithTrash(next) : commitRecords(next))) return t("status.storageError");
        showUndoSnackbar(range);
      }
    );
  });
  app.querySelectorAll("[data-month-filter]").forEach(
    (el) =>
      (el.onclick = () => {
        const today = todayLocal(),
          start = today.slice(0, 7) + "-01",
          prev = shift(start, -1);
        recordDateFrom = el.dataset.monthFilter ? prev.slice(0, 7) + "-01" : start;
        recordDateTo = el.dataset.monthFilter ? prev : today;
        pageIndex = 0;
        render();
      })
  );
}

function graphBounds() {
  return (
    customRange ||
    (chartPeriod === "all"
      ? { from: state.records[0]?.dt || todayLocal(), to: todayLocal() }
      : recentRange(todayLocal(), +chartPeriod))
  );
}
function graphRows() {
  const { from, to } = graphBounds();
  const raw = filterRecordsByDateRange(state.records, from, to);
  return aggregate(
    graphFilter ? raw.filter((r) => r.wt >= graphFilter.low && r.wt <= graphFilter.high) : raw,
    grouping
  );
}
function graphControls(rows) {
  const { from, to } = graphBounds();
  const ordered = rows.map((r) => r.wt).sort((a, b) => a - b);
  const median = avg(ordered.slice(Math.floor((ordered.length - 1) / 2), Math.floor(ordered.length / 2) + 1));
  return `<details class="options7" id="rangeTools" ${customRange || grouping ? "open" : ""}>
    <summary>${lang("期間と表示", "Range and display")} · ${from || "…"} – ${to || "…"}</summary>
    <form id="dates7"><div class="date-range-fields">
    <label>${t("records.from")}<input name="from" type="date" max="${todayLocal()}" value="${from}"></label>
    <label>${t("records.to")}<input name="to" type="date" max="${todayLocal()}" value="${to}"></label></div>
    <button class="chip" type="submit">${lang("期間を適用", "Apply dates")}</button></form>
    <label>${lang("集計（平均・最終記録日で表示）", "Group by mean at last recorded date")}<select id="group7">
    ${[
      ["", "実測", "Raw"],
      ["week", "週平均", "Weekly mean"],
      ["month", "月平均", "Monthly mean"],
    ]
      .map(([k, j, e]) => renderOption(k, grouping, lang(j, e)))
      .join("")}</select></label>
    ${
      priorRange(rows)
        ? `<p>${priorRange(rows).from} – ${priorRange(rows).to} · ${priorRange(rows).low} – ${
            priorRange(rows).high
          } kg</p>`
        : ""
    }
    ${cmd("event7", "出来事の縦線", "Event markers")}
    ${flag("showBand7", "直前30日の最小・最大を帯で表示", "Show preceding 30-day range")}
    ${choice7(
      "smooth7",
      "指数平滑（表示のみ・実測点は維持）",
      "Exponential smoothing (visual only, keeps points)",
      [
        ["", "なし", "Off"],
        ["0.2", "強", "High"],
        ["0.5", "中", "Medium"],
        ["0.8", "弱", "Low"],
      ]
    )}
    ${flag("gridDays", "週末・月初の区切り（長期は年初）", "Weekend, month or year guides")}
    ${flag("highlightMatches", "履歴の検索結果を囲む（実測）", "Circle history matches on raw data")}
    ${flag("percentage", "基準からの差を割合で表示", "Show % change from reference")}
    ${cmd("comparePoints", "選択点を基準にする・解除", "Set or clear reference point")}
    ${[
      ["fixedAxis", "縦軸の範囲（範囲外は自動拡張）", "Axis range (expands for exceptions)"],
      ["band", "本人指定の範囲", "Personal band"],
      ["omit", "範囲外を一時除外", "Temporarily exclude values outside range"],
    ]
      .map(([key, j, e]) => {
        const range = key === "omit" ? graphFilter : state.settings[key];
        if (key === "band" && state.settings.logOnly) return "";
        return `<details><summary>${lang(j, e)} ${
          range ? Number(range.low) + " – " + Number(range.high) + "kg" : ""
        }</summary>
      <form data-bounds="${key}"><label>${lang(
          "下限",
          "Lower"
        )} kg<input name="low" required type="number" min="1" max="500" step=".01" value="${escapeAttr(
          range?.low
        )}"></label><label>${lang(
          "上限",
          "Upper"
        )} kg<input name="high" required type="number" min="1" max="500" step=".01" value="${escapeAttr(
          range?.high
        )}"></label>
      <button type="submit" class="chip">${lang("適用", "Apply")}</button><button type="reset" class="chip">${lang(
          "解除",
          "Clear"
        )}</button></form></details>`;
      })
      .join("")}
    ${flag("noAverage", "平均線を隠す", "Hide average")}
    ${flag("noLineGoal", "目標線を隠す", "Hide goal")}
    ${flag("noForecast", "予測を隠す", "Hide forecasts")}
    ${choice7("imageBackground", "共有画像の背景", "Image background", [
      ["", "テーマ", "Theme"],
      ["white", "白", "White"],
      ["dark", "暗色", "Dark"],
    ])}
    ${choice7("imageShape", "共有画像の比率", "Image shape", [
      ["", "元の比率", "Original"],
      ["square", "正方形", "Square"],
      ["wide", "横長", "Landscape"],
    ])}
    ${flag("relativeImage", "共有画像を日数と変化量だけにする", "Only elapsed days and changes in image")}
    ${flag("dotsOnly", "実測点のみ（線なし）", "Points only")}
    ${flag("annotate", "メモと最高・最低値を表示", "Mark notes and extrema")}
    ${choice7(
      "averageWindow",
      "移動平均の件数",
      "Moving average entries",
      ["7", "3", "14", "30"].map((v) => [v, v, v])
    )}
    ${choice7("lineStyle", "線種", "Line style", [
      ["", "実線", "Solid"],
      ["dash", "長い破線", "Long dash"],
    ])}
    <p>${lang("中央値", "Median")} ${median ?? "—"} kg · ${recordCount(
    rows.reduce((v, r) => v + (r.count || 1), 0)
  )}</p>
  </details>
          ${
            graphFilter
              ? `<p>${lang("一時除外", "Temporarily excluded")} · ${
                  filterRecordsByDateRange(state.records, from, to).length -
                  rows.reduce((v, r) => v + (r.count || 1), 0)
                }</p>`
              : ""
          }
  ${
    !state.settings.noForecast && !state.settings.logOnly && !grouping && !state.settings.dotsOnly
      ? `<p class="helper">${lang(
          "予測は直近14日の直線近似から最長14日。確定値ではありません。対象件数",
          "Forecast up to 14 days using a linear fit over the last 14 days. Estimates only. Sample size"
        )} · ${rows.filter((r) => r.dt >= shift(todayLocal(), -13)).length}</p>`
      : ""
  }
  <div class="range-actions">${cmd("earlier", "← 前の期間", "← Earlier")}${cmd(
    "current",
    "今日まで",
    "To today"
  )}${cmd("later", "次の期間 →", "Later →")}${cmd("expand", "拡大・戻る", "Expand / close")}</div>
  ${
    grouping
      ? `<p class="helper">${
          grouping === "week" ? lang("週平均", "Weekly mean") : lang("月平均", "Monthly mean")
        } · ${lang("件数は期間ごとの平均値の数です。", "Count represents grouped means.")}</p>`
      : ""
  }`;
}
function graphTable(rows) {
  return `<table><thead><tr><th>${t(
    "entry.date"
  )}</th><th>kg</th><th>± kg</th><th>BMI</th><th>%</th></tr></thead><tbody>${rows
    .map(
      (r, i) =>
        `<tr><td>${r.dt}${r.count ? " (" + r.count + ")" : ""}</td><td>${r.wt}</td><td>${
          i ? Math.round((r.wt - rows[i - 1].wt) * 100) / 100 : "—"
        }</td><td>${r.bmi ?? "—"}</td><td>${r.bf ?? "—"}</td></tr>`
    )
    .join("")}</tbody></table>`;
}
function graphEvents(panel) {
  const redraw = () => {
    const rows = graphRows();
    panel.outerHTML = chartPanel(rows);
    bindChart();
    drawChart(rows);
  };
  const canvas = panel.querySelector("#chart");
  panel.querySelector('[data-do="event7"]').onclick = editEvents;
  compareStart = null;
  panel.querySelector('[data-do="comparePoints"]').onclick = (e) => {
    compareStart = compareStart
      ? null
      : graphRows().find((r) => r.dt === panel.querySelector("#editPoint")?.dataset.date) || graphRows()[0];
    e.currentTarget.textContent = compareStart
      ? compareStart.dt + " · " + lang("比較解除", "Clear reference")
      : lang("基準を指定", "Set reference");
    canvas.focus();
  };
  for (const form of panel.querySelectorAll("[data-bounds]")) {
    const apply = (range) => {
      const key = form.dataset.bounds;
      if (key === "omit") graphFilter = range;
      else if (!optionSave({ [key]: range }, false)) return;
      redraw();
      app.querySelector("#rangeTools").open = true;
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const fields = new FormData(form),
        low = +fields.get("low"),
        high = +fields.get("high");
      if (low >= high) return alert(lang("上下限を確認してください", "Check bounds"));
      apply({ low, high });
    };
    form.onreset = (e) => {
      e.preventDefault();
      apply(null);
    };
  }
  let pinch;
  canvas.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 2) return;
    const [a, b] = e.touches,
      box = canvas.getBoundingClientRect();
    pinch = {
      distance: Math.abs(a.clientX - b.clientX),
      ratio: Math.min(1, Math.max(0, ((a.clientX + b.clientX) / 2 - box.left - 40) / Math.max(1, box.width - 80))),
    };
  });
  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (!pinch || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      pinch.end = Math.abs(e.touches[0].clientX - e.touches[1].clientX);
    },
    { passive: false }
  );
  canvas.addEventListener("touchcancel", () => (pinch = null));
  canvas.addEventListener("touchend", () => {
    const p = pinch;
    pinch = null;
    if (!p?.end || Math.abs(p.distance - p.end) < 10) return;
    const list = graphRows();
    if (list.length < 2) return;
    const start = list[0].dt,
      days = daysBetween(start, list.at(-1).dt),
      width = Math.max(2, Math.min(36500, Math.round((days * p.distance) / p.end)));
    const from = shift(start, Math.round(p.ratio * (days - width)));
    customRange = { from, to: shift(from, width) > todayLocal() ? todayLocal() : shift(from, width) };
    redraw();
  });
  panel.querySelector("#dates7").onsubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      from = form.get("from"),
      to = form.get("to");
    if (from && to && from > to) return alert(lang("開始日と終了日を確認してください", "Check the date order"));
    customRange = { from, to };
    redraw();
  };
  panel.querySelector("#group7").onchange = (e) => {
    grouping = e.target.value;
    redraw();
  };
  for (const [key, n] of [
    ["earlier", -1],
    ["later", 1],
    ["current", 0],
  ]) {
    panel.querySelector(`[data-do="${key}"]`).onclick = () => {
      const { from, to } = graphBounds(),
        end = to || todayLocal();
      const width = Math.max(1, daysBetween(from || state.records[0]?.dt || end, end) + 1);
      const next = n ? shift(end, width * n) : todayLocal();
      if (!next || next > todayLocal()) return;
      customRange = { from: shift(next, 1 - width), to: next };
      redraw();
    };
  }
  panel.querySelector('[data-do="expand"]').onclick = () => {
    panel.classList.toggle("expanded7");
    drawChart();
  };
  panel.querySelectorAll("[data-pref]").forEach(
    (el) =>
      (el.onchange = () => {
        if (optionSave({ [el.dataset.pref]: el.type === "checkbox" ? el.checked : el.value }, false)) {
          if (el.dataset.pref === "noForecast") render();
          else {
            redraw();
            app.querySelector("#rangeTools").open = true;
          }
        }
      })
  );
  panel.querySelectorAll("[data-line]").forEach((el) => {
    const key = { average: "noAverage", goal: "noLineGoal", forecast: "noForecast" }[el.dataset.line];
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.onclick = () => optionSave({ [key]: true });
    el.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        el.click();
      }
    };
  });
  const table = panel.querySelector("#table7");
  table.ontoggle = () => {
    table.lastElementChild.innerHTML = table.open ? graphTable(graphRows()) : "";
  };
  const edit = panel.querySelector("#editPoint");
  if (edit) edit.onclick = () => editRecord(edit.dataset.date);
}
function miniLine(rows, key, label) {
  const points = rows.map((r, i) => [i, r[key]]).filter(([, v]) => Number.isFinite(v));
  if (!points.length) return "";
  const a = points.map((p) => p[1]),
    min = Math.min(...a),
    max = Math.max(...a);
  const path = points
    .map(([i, v]) =>
      [5 + (i * 290) / Math.max(1, rows.length - 1), 55 - ((v - min) * 48) / (max - min || 1)].join(",")
    )
    .join(" ");
  return `<figure class="mini7"><figcaption>${label} · ${min} – ${max}</figcaption><svg viewBox="0 0 300 62" role="img" aria-label="${label}"><polyline points="${path}" stroke="currentColor" fill="none" stroke-width="2"/>${
    points.length === 1 ? `<circle cx="${path.split(",")[0]}" cy="55" r="3" fill="currentColor"/>` : ""
  }</svg></figure>`;
}
function bodyCharts() {
  const list = graphRows().map((r) => ({
    ...r,
    fat: r.bf == null ? null : +((r.bf * r.wt) / 100).toFixed(2),
    lean: r.bf == null ? null : +(r.wt * (1 - r.bf / 100)).toFixed(2),
  }));
  if (!list.length) return t("summary.noData");
  return (
    `<output id="bodyValue" aria-live="polite"></output><input type="range" aria-label="${lang(
      "測定日",
      "Measurement date"
    )}" min="0" max="${list.length - 1}" value="${list.length - 1}" id="bodyIndex"><p>${lang(
      "記録順。未入力を除いた推移",
      "In entry order, excluding missing values"
    )}</p>` +
    [
      ["wt", lang("体重", "Weight") + " kg"],
      ["bmi", "BMI"],
      ["bf", lang("体脂肪率", "Body fat") + " %"],
      ["fat", lang("体脂肪量", "Fat mass") + " kg"],
      ["lean", lang("除脂肪量", "Lean mass") + " kg"],
    ]
      .map(([k, l]) => miniLine(list, k, l))
      .join("")
  );
}

function bindBodyCharts(section) {
  const rows = graphRows(),
    slider = section.querySelector("#bodyIndex");
  if (!slider) return;
  const charts = section.querySelectorAll("svg");
  slider.oninput = () => {
    const i = +slider.value,
      r = rows[i],
      x = 5 + (i * 290) / Math.max(1, rows.length - 1);
    const fat = r.bf == null ? null : (r.wt * r.bf) / 100;
    section.querySelector("output").textContent =
      `${r.dt} · ${r.wt} kg · ${r.bf ?? "—"} %` +
      (fat == null
        ? ""
        : " · " +
          lang("脂肪量", "Fat") +
          " " +
          fat.toFixed(2) +
          " kg · " +
          lang("除脂肪量", "Lean") +
          " " +
          (r.wt - fat).toFixed(2) +
          " kg");
    charts.forEach((svg) => {
      svg.querySelector("line")?.remove();
      svg.insertAdjacentHTML(
        "beforeend",
        `<line x1="${x}" x2="${x}" y1="0" y2="62" stroke="currentColor" stroke-dasharray="3 2"/>`
      );
    });
  };
  charts.forEach(
    (svg) =>
      (svg.onclick = (e) => {
        const x = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
        slider.value = Math.round(((x - 5) / 290) * (rows.length - 1));
        slider.oninput();
      })
  );
  slider.oninput();
}
// Saved layouts refer to cards by position, so a removed card leaves an empty slot.
function insightCards() {
  return [
    [lang("勢い", "Momentum Score"), renderMomentumScore, 0],
    [lang("継続バッジ", "Streak Rewards"), renderStreakRewards, 0],
    [lang("変化ペース", "Weight Velocity"), renderWeightVelocity, 0],
    [],
    [lang("体脂肪率", "Body Fat Stats"), renderBodyFatStats, 0],
    [lang("共有", "Share Progress"), renderShareProgress, 0],
    [lang("月別件数", "Entry Count By Month"), renderEntryCountByMonth, 0],
    [lang("日々の変動", "Daily Fluctuation"), renderDailyFluctuation, 0],
    [lang("目標日", "Goal Countdown"), renderGoalCountdown, 0],
    [lang("前週比", "Week Over Week"), renderWeekOverWeek, 0],
    [lang("傾向", "Trend Summary"), renderTrendSummary, 0],
    [lang("記録期間", "Tracking Anniversary"), renderTrackingAnniversary, 0],
    [lang("予測幅", "Weight Confidence"), renderWeightConfidence, 0],
    [lang("月別変化", "Monthly Change"), renderMonthlyChange, 0],
    [lang("直近の体重", "Weight Sparkline"), renderWeightSparkline, 0],
    [lang("入力状況", "Data Completeness"), renderDataCompleteness, 0],
    [lang("自己記録", "Personal Best"), renderPersonalBest, 0],
    [lang("曜日平均", "Day Of Week Avg"), renderDayOfWeekAvg, 1],
    [lang("安定度", "Stability"), renderStability, 1],
    [lang("BMI分布", "BMIDistribution"), renderBMIDistribution, 1],
    [lang("次の節目", "Next Milestones"), renderNextMilestones, 1],
    [lang("平日と週末", "Weekday Weekend"), renderWeekdayWeekend, 1],
    [lang("連続記録", "Consistency Streak"), renderConsistencyStreak, 1],
    [lang("順位", "Weight Percentile"), renderWeightPercentile, 1],
    [lang("移動平均", "Moving Averages"), renderMovingAverages, 1],
    [lang("体重範囲", "Weight Range"), renderWeightRange, 1],
    [lang("タグ別", "Tag Impact"), renderTagImpact, 1],
    [lang("期間記録", "Best Period"), renderBestPeriod, 1],
    [lang("記録頻度", "Weekly Frequency"), renderWeeklyFrequency, 1],
    [lang("ばらつき", "Weight Variance"), renderWeightVariance, 1],
    [lang("横ばいの期間", "Weight Plateau"), renderWeightPlateau, 1],
    [lang("未記録期間", "Record Gaps"), renderRecordGaps, 1],
    [lang("季節", "Seasonality"), renderSeasonality, 1],
    [lang("体重分布", "Weight Distribution"), renderWeightDistribution, 1],
    [lang("曜日別変化", "Day Of Week Change"), renderDayOfWeekChange, 1],
    [lang("過去の記録", "Personal Records"), renderPersonalRecords, 1],
    [lang("回帰分析", "Weight Regression"), renderWeightRegression, 1],
    [lang("BMI履歴", "BMIHistory"), renderBMIHistory, 1],
    [lang("ヒートマップ", "Weight Heatmap"), renderWeightHeatmap, 1],
  ];
}

function insights(section) {
  if (state.settings.logOnly) return "";
  const prefs = state.settings.cards || {};
  const cards = insightCards();
  if (section === "menu") {
    return `<details class="panel options7"><summary>${lang(
      "分析の目次・並べ替え",
      "Analytics index and layout"
    )}</summary>
      ${cmd("resetCards", "初期表示に戻す", "Restore defaults")}
      ${cards
        .map(
          ([name, fn, detail], i) => fn ? `<div class="card-choice">
      <button type="button" data-jump="${i}" class="chip">${name}${needed(i)}</button>
      <select aria-label="${name}" data-card="${i}">${[
            ["", "標準", "Default"],
            ["pin", "先頭", "Pin"],
            ["hide", "非表示", "Hide"],
          ]
            .map(([k, j, e]) => renderOption(k, prefs[i] || "", lang(j, e)))
            .join("")}</select></div>` : ""
        )
        .join("")}</details>`;
  }
  return cards
    .map(([name, fn, detail], i) => {
      if (!fn || prefs[i] === "hide" || section !== (prefs[i] === "pin" ? "top" : detail ? "detail" : "main")) return "";
      if (state.settings.noForecast && [2, 8, 10, 12, 36].includes(i)) return "";
      const html = fn();
      return html ? `<div id="insight-${i}" tabindex="-1">${html}${cardGuide(i)}</div>` : "";
    })
    .join("");
}
function bindInsights() {
  app.querySelectorAll("[data-card]").forEach(
    (el) =>
      (el.onchange = () => {
        if (optionSave({ cards: { ...state.settings.cards, [el.dataset.card]: el.value } })) {
          const current = app.querySelector(`[data-card="${el.dataset.card}"]`);
          current.closest("details").open = true;
          current.focus();
        }
      })
  );
  app.querySelector('[data-do="resetCards"]')?.addEventListener("click", () => optionSave({ cards: {} }));
  app.querySelectorAll("[data-jump]").forEach(
    (el) =>
      (el.onclick = () => {
        const i = el.dataset.jump;
        if (insightCards()[i][2] && !showAdvancedAnalytics) {
          showAdvancedAnalytics = true;
          render();
        }
        const dest = document.getElementById("insight-" + i);
        if (dest) {
          dest.focus();
          dest.scrollIntoView({ block: "center" });
        } else
          setStatus(
            lang("データ不足または非表示の項目です。", "Not enough data or this item is hidden."),
            "error"
          );
      })
  );
  const preview = app.querySelector(".sht-preview");
  if (preview) {
    const update = () => {
      const lines = [...app.querySelectorAll("[data-share-item]:checked")].map((el) => el.value);
      const relative = app.querySelector("#relative7");
      const fields = app.querySelectorAll("[data-share-item]");
      fields.forEach((el) => (el.disabled = relative.checked));
      relative.onchange = update;
      if (relative.checked) lines.splice(0, lines.length, fields[1].value);
      preview.textContent = lines.join("\n");
      app
        .querySelectorAll('[data-action="copy-share"],[data-do="shareText"]')
        .forEach((b) => (b.disabled = !lines.length));
    };
    app.querySelectorAll("[data-share-item]").forEach((el) => (el.onchange = update));
    app.querySelector('[data-do="shareText"]')?.addEventListener("click", async () => {
      try {
        if (sampleReadonly()) return;
        await navigator.share({ text: preview.textContent });
      } catch (e) {
        if (e.name !== "AbortError") setStatus(t("share.error"), "error");
      }
    });
    update();
  }
}
function fileControls() {
  const fields = ["date", "weight", "bmi", "bodyFat", "source", "note"];
  return `<details id="file7" class="options7"><summary>${lang(
    "CSV・Excelの設定",
    "CSV and Excel options"
  )}</summary>
    <p>${lang("出力する列（日付と体重は必須）", "Export columns. Date and weight are required.")}</p>
    ${fields
      .map(
        (k, i) =>
          `<label class="toggle7"><input type="checkbox" data-column="${k}" checked ${i < 2 ? "disabled" : ""}>${t(
            "export.header." + k
          )}</label>`
      )
      .join("")}
    <p class="helper">${lang(
      "朝と夜を分けた記録があると、朝と夜を別の行にして「時間帯」と「代表値」の列を付けます。代表値はグラフに使う記録です。",
      "Morning and evening readings are written as separate rows, with Time of day and Daily value columns. The daily value is the reading used for charts."
    )}</p>
    <label>${lang("見出し", "Headers")}<select id="fileLang">${renderOption(
    "ja",
    state.settings.language,
    "日本語"
  )}${renderOption("en", state.settings.language, "English")}</select></label>
    <label>${lang(
      "日付（両形式とも再取込可）",
      "Date, both formats supported"
    )}<select id="fileDate"><option value="">2026-04-03</option><option value="ja">2026年04月03日</option></select></label>
    <label class="toggle7"><input type="checkbox" id="newFirst">${lang(
      "新しい順で出力",
      "Export newest first"
    )}</label>
    <label class="toggle7"><input type="checkbox" id="monthSheet">${lang(
      "Excelに月別集計を追加",
      "Add monthly sheet to Excel"
    )}</label>
    <hr><strong>${lang("CSV・Excel読込の設定", "CSV and Excel input")}</strong>
    <label class="toggle7"><input type="checkbox" id="mapColumns">${lang(
      "見出し行から列を手動指定",
      "Map header row manually"
    )}</label>
    <label>${lang(
      "Excel読込（数式を除く先頭128列）",
      "Import Excel (first 128 columns, excluding formulas)"
    )}<input type="file" id="book7" accept=".xlsx"></label>
    <label>${lang(
      "複数CSVをまとめて照合（同じ列設定）",
      "Compare CSV files with the same settings"
    )}<input type="file" multiple id="multi7" accept=".csv"></label>
    ${cmd("year7", "年別にJSONを保存", "Export JSON by year")}
    ${cmd("presets7", "検索と出力の設定を保存・適用", "Save and apply search and export presets")}
    <label>${lang(
      "文字コード",
      "Encoding"
    )}<select id="fileEncoding"><option value="utf-8">UTF-8</option><option value="shift_jis">Shift JIS</option></select></label>
    <label>${lang(
      "日付の順序",
      "Date order"
    )}<select id="fileOrder"><option value="">YYYY-MM-DD</option><option value="mdy">03/04/2026 → 2026-03-04</option><option value="dmy">03/04/2026 → 2026-04-03</option></select></label>
    <label>${lang(
      "体重単位",
      "Weight unit"
    )}<select id="fileUnit"><option>kg</option><option>lb</option></select></label>
    <label class="toggle7"><input type="checkbox" id="fileBlanks">${lang(
      "BMI・体脂肪の「-」「未測定」「N/A」を空欄にする",
      "Treat -, 未測定 and N/A as missing BMI or fat"
    )}</label>
  </details>`;
}
function exportTable(records) {
  const local = createTranslator(app.querySelector("#fileLang").value);
  const fields = Array.from(app.querySelectorAll("[data-column]:checked"), (el) => el.dataset.column);
  const keys = { date: "dt", weight: "wt", bodyFat: "bf", bmi: "bmi", note: "note", source: "source" };
  // Keep the usual columns unless a day in this file has a period.
  if (records.some((r) => r.period)) fields.push("period", "daily");
  const headers = fields.map((k) => local("export.header." + k));
  const japanese = app.querySelector("#fileDate").value;
  const readings = readingRows(records);
  const ordered = app.querySelector("#newFirst").checked ? readings.reverse() : readings;
  const rows = ordered.map((r) =>
    fields.map((k) => {
      // Old sums can be stored as 78.80000000000001, which an import would reject.
      if (k === "weight") return Math.round(r.wt * 100) / 100;
      if (k === "period") return r.period ? local("export.period." + r.period) : "";
      if (k === "daily") return r.daily ? local("export.daily.yes") : "";
      if (k === "date" && japanese) return r.dt.replace("-", "年").replace("-", "月") + "日";
      return r[keys[k]] ?? (k === "source" ? "manual" : "");
    })
  );
  return { rows, headers, fields };
}
function importOptions() {
  return {
    order: app.querySelector("#fileOrder")?.value,
    unit: app.querySelector("#fileUnit")?.value,
    blanks: app.querySelector("#fileBlanks")?.checked,
    encoding: app.querySelector("#fileEncoding")?.value || "utf-8",
  };
}
function backupInfo() {
  const meta = state.transfer || {};
  const dates = new Set(meta.dates || []);
  const added = meta.dates ? state.records.filter((r) => !dates.has(r.dt)).length : 0;
  return `<div class="options7">
    ${
      meta.at
        ? `<p>${lang("前回の書き出し開始", "Last export started")} · ${escapeAttr(meta.at)} · ${
            meta.dates?.length ?? 0
          } ＋ ${added}${lang("件追加", " new")}</p>`
        : ""
    }
    ${choice7("backupDays", "アプリ内のバックアップ案内", "In-app backup reminder", [
      ["0", "なし", "Off"],
      ["7", "7日", "7 days"],
      ["30", "30日", "30 days"],
      ["90", "90日", "90 days"],
    ])}
    ${
      meta.log?.length
        ? `<details><summary>${lang("取込履歴", "Import history")}</summary>${meta.log
            .map(
              (r, i) =>
                `<p>${escapeAttr(r.at)} · ${escapeAttr(r.type)} · ${Number(r.count)} ${
                  Array.isArray(r.result)
                    ? `<button type="button" class="chip" data-diff7="${i}">${lang("差分", "Changes")}</button>`
                    : ""
                } <button type="button" class="chip" data-forget="${i}">${lang(
                  "履歴を消す",
                  "Forget"
                )}</button></p>`
            )
            .join("")}</details>`
        : ""
    }</div>`;
}
function updateTransfer(data) {
  const transfer = { ...state.transfer, ...data };
  if (!persist({ transfer }, ["transfer"])) return false;
  state.transfer = transfer;
  return true;
}
function backupDue() {
  if (!state.records.length || !+state.settings.backupDays) return "";
  const last = state.transfer.at?.slice(0, 10) || state.records[0].dt;
  return daysBetween(last, todayLocal()) >= +state.settings.backupDays
    ? `<p class="panel">${lang(
        "設定のJSONから記録をバックアップできます。",
        "Back up your data with JSON in Settings."
      )}</p>`
    : "";
}
function bindImportTools(rows, errors, profile, settings, format, original, plan) {
  const sheet = document.querySelector("dialog.record-sheet");
  if (!sheet) return;
  sheet.querySelector("#backupBefore").onclick = async () => {
    try {
      await downloadFile(JSON.stringify(backupPayload(state, "all")), "before-import.json", "application/json");
      sheet.querySelector("#backupBefore").textContent = t("status.exported");
    } catch (e) {
      if (e.name !== "AbortError") sheet.querySelector(".sheet-error").textContent = t("export.error");
    }
  };
  sheet.querySelector("#restrictDates").onclick = () => {
    const from = sheet.querySelector("#importFrom").value,
      to = sheet.querySelector("#importTo").value;
    if (from && to && from > to) {
      sheet.querySelector(".sheet-error").textContent = t("entry.invalidDate");
      return;
    }
    const subset = original.filter((r) => r?.dt && (!from || r.dt >= from) && (!to || r.dt <= to));
    if (!subset.length) {
      sheet.querySelector(".sheet-error").textContent = t("import.empty");
      return;
    }
    sheet.querySelector("[data-cancel]").click();
    previewImport(subset, errors, profile, settings, format, original, { from, to });
  };
  sheet.querySelector("#reportImport").onclick = async () => {
    const report = {
      format,
      added: plan.added,
      duplicates: plan.duplicates,
      skipped: plan.skipped,
      errors: errors.map((e) => e.split(' "')[0].replace(/[^A-Za-z0-9 :/]/g, "")),
      reasons: Object.fromEntries(plan.reasons),
    };
    try {
      await downloadFile(JSON.stringify(report, null, 2), "import-report.json", "application/json");
    } catch (e) {
      if (e.name !== "AbortError") sheet.querySelector(".sheet-error").textContent = t("export.error");
    }
  };
}

function goalRows() {
  const s = state.settings;
  const rows = s.goalStart ? state.records.filter((r) => r.dt >= s.goalStart) : state.records;
  if (!rows.length) return rows;
  const base = s.goalMode === "maintain" ? s.goalWeight : s.goalBase;
  if (!base) return rows;
  // The baseline drives progress only. Forecasts skip rows marked as synthetic.
  return [{ ...rows[0], wt: base, synthetic: true }, ...rows];
}
function goalControls() {
  const s = state.settings;
  const previous = Array.isArray(s.goalHistory) ? s.goalHistory : [];
  const baseline = goalRows()[0]?.wt,
    latest = state.records.at(-1)?.wt;
  const reached =
    s.goalWeight &&
    baseline &&
    (baseline === s.goalWeight
      ? latest === baseline
      : baseline > s.goalWeight
      ? latest <= s.goalWeight
      : latest >= s.goalWeight);
  return `${
    reached
      ? `<p>${lang("目標に到達しました。次の設定を選べます。", "Goal reached. Choose what comes next.")}</p>${cmd(
          "maintain7",
          "維持",
          "Maintain"
        )}${cmd("newGoal7", "新しい目標", "New goal")}${cmd("log7", "記録のみ", "Log only")}`
      : ""
  }<details class="options7"><summary>${lang("目標の基準・履歴", "Goal baseline and history")}</summary>
    <label>${lang("目的", "Purpose")}<select id="goalMode">${[
    ["", "自動", "Automatic"],
    ["loss", "減量", "Loss"],
    ["maintain", "維持", "Maintain"],
    ["gain", "増量", "Gain"],
  ]
    .map(([k, j, e]) => renderOption(k, s.goalMode || "", lang(j, e)))
    .join("")}</select></label>
    <label>${lang(
      "開始日（任意）",
      "Start date (optional)"
    )}<input type="date" id="goalStart" max="${todayLocal()}" value="${escapeAttr(s.goalStart)}"></label>
    <label>${lang(
      "基準体重（任意、kg）",
      "Baseline (optional, kg)"
    )}<input id="goalBase" inputmode="decimal" value="${escapeAttr(s.goalBase)}"></label>
    ${s.goalWeight ? cmd("steps7", "中間目標", "Milestones") : ""}${
    s.goalWeight
      ? cmd("pauseGoal", "目標を休止", "Pause goal")
      : s.pausedGoal
      ? cmd("resumeGoal", "目標を再開", "Resume goal")
      : ""
  }
    ${
      previous.length
        ? `<p>${lang("過去の目標と到達日", "Past goals and dates reached")}</p>${previous
            .map(
              (row) =>
                `<p>${escapeAttr(row.start)} → ${escapeAttr(row.end)} · ${Number(row.target)}kg · ${lang(
                  "実測",
                  "Actual"
                )} ${
                  state.records.filter((r) => r.dt >= row.start && r.dt <= row.end).at(-1)?.wt ?? "—"
                }kg · ${escapeAttr(row.reached || "—")}</p>`
            )
            .join("")}`
        : ""
    }
  </details>`;
}
function storeGoal() {
  const raw = goalDraft.toString().trim();
  const goalWeight = raw ? validateWeight(raw).weight : null;
  if (raw && !goalWeight) return setStatus(t("weight.range"), "error");
  const goalStart = app.querySelector("#goalStart").value;
  const base = app.querySelector("#goalBase").value.trim();
  const goalBase = base ? validateWeight(base).weight : null;
  if (base && !goalBase) return setStatus(t("weight.range"), "error");
  if (goalStart && (!isValidISODate(goalStart) || goalStart > todayLocal()))
    return setStatus(t("entry.invalidDate"), "error");
  const goalMode = app.querySelector("#goalMode").value;
  const start = goalBase ?? state.records.find((r) => r.dt >= goalStart)?.wt;
  if (
    goalWeight &&
    ((goalMode === "gain" && !(goalWeight > start)) || (goalMode === "loss" && !(goalWeight < start)))
  )
    return setStatus(
      lang("基準体重と目標の方向を確認してください。", "Check baseline and goal direction."),
      "error"
    );
  const old = state.settings;
  const history = [...(old.goalHistory || [])];
  const target = old.goalWeight || old.pausedGoal;
  if (
    target &&
    (target !== goalWeight ||
      goalStart !== (old.goalStart || "") ||
      goalMode !== (old.goalMode || "") ||
      goalBase !== (old.goalBase ?? null))
  ) {
    const list = state.records.filter((r) => r.dt >= (old.goalStart || ""));
    const first = old.goalBase ?? list[0]?.wt;
    const reached = list.find((r) =>
      old.goalMode === "maintain" || first === target
        ? r.wt === target
        : first > target
        ? r.wt <= target
        : r.wt >= target
    );
    history.unshift({
      start: old.goalStart || list[0]?.dt || todayLocal(),
      end: todayLocal(),
      target,
      reached: reached?.dt,
    });
  }
  const settings = { ...old, goalWeight, goalStart, goalMode, goalBase, goalHistory: history, pausedGoal: null };
  if (commitRecords(state.records, null, settings)) showUndoSnackbar(t("goal.saved"));
}

async function consumeEntry() {
  if (document.querySelector("dialog") || !app.querySelector("[data-tab]")) return;
  try {
    const request = await RainbowDevice.consumeEntry();
    if (!request.open) return;
    if (sampleMode) exitSampleMode();
    if (request.weight && !validateWeight(request.weight).valid) return;
    const existing = state.records.find((r) => r.dt === todayLocal());
    if (
      request.weight &&
      !confirm(
        [
          todayLocal(),
          existing ? detailsText(existing) + " → " : "",
          request.weight + " kg",
          lang("下書きに反映しますか？ 保存前に内容を確認してください。", "Use as draft? Review before saving."),
        ].join(" ")
      )
    )
      return;
    if (
      (state.form.note || state.form.bodyFat || state.form.tags || state.form.date !== todayLocal()) &&
      !confirm(lang("入力途中の内容を破棄して今日の入力へ進みますか？", "Discard unsaved fields and open today?"))
    )
      return;
    stopCapture();
    explicitDate = false;
    activeTab = "input";
    activeEntryMode = weightSource = "manual";
    state.form = {
      ...pickerValue(request.weight || quickWeight),
      weight: request.weight ? String(request.weight) : "",
      date: todayLocal(),
      bodyFat: "",
      note: "",
      imageName: "",
    };
    render();
    window.scrollTo(0, 0);
  } catch {
    setStatus(t("status.storageError"), "error");
  }
}
function bindHealth() {
  const day = app.querySelector("#healthDay");
  if (!day) return;
  const buttons = app.querySelectorAll('[data-do="healthRead"],[data-do="healthWrite"]');
  for (const button of buttons)
    button.onclick = async () => {
      const date = day.value,
        write = button.dataset.do === "healthWrite",
        entry = state.records.find((r) => r.dt === date);
      if (sampleReadonly()) return;
      if (!isValidISODate(date) || date > todayLocal()) return setStatus(t("entry.invalidDate"), "error");
      if (write && (!entry || blocked || conflict)) return setStatus(t("records.noMatch"), "error");
      if (
        write &&
        !confirm(
          date +
            " · " +
            entry.wt +
            "kg\n" +
            lang(
              "ヘルスケアに保存しますか？アプリ内の削除はヘルスケアに反映されません。",
              "Save to Health? Deletions here will not remove Health samples."
            )
        )
      )
        return;
      buttons.forEach((b) => (b.disabled = true));
      try {
        const result = await RainbowDevice.health({ date, write, weight: entry?.wt });
        if (write)
          return setStatus(
            result.duplicate
              ? lang("同じ日の同じ体重は登録済みです。", "Already recorded on this date.")
              : lang("ヘルスケアに保存しました。", "Saved to Health.")
          );
        if (!day.isConnected) return;
        if (!result.values?.length)
          return setStatus(
            lang(
              "データがないか、許可されていません。手入力を使えます。",
              "No data or access. Manual entry is available."
            )
          );
        importSession++;
        previewImport(
          result.values
            .slice()
            .reverse()
            .map((wt) => ({ dt: date, wt })),
          [],
          undefined,
          undefined,
          "Health"
        );
      } catch {
        setStatus(
          lang(
            "ヘルスケアの利用可否と許可を確認してください。手入力を使えます。",
            "Check Health availability and permission. Manual entry is available."
          ),
          "error"
        );
      } finally {
        buttons.forEach((b) => (b.disabled = false));
      }
    };
}
function deviceControls() {
  if (!isNativePlatform) return "";
  return `<section class="panel options7"><h2>${lang("ヘルスケア", "Apple Health")}</h2>
    <p>${lang(
      "本人が選んだ日だけ体重を読み込みます。書込は別操作です。重複確認のため読込も要求します。許可されない場合、他のアプリの重複は確認できません。時刻は正午（今日の正午前は現在時刻）です。自動同期はありません。",
      "Read body mass for one day. Export is separate and requests read access for duplicate checking. Without it, duplicates from other apps may be invisible. Entries use noon or the current time if earlier today. No automatic sync."
    )}</p>
    <label>${t(
      "entry.date"
    )}<input type="date" id="healthDay" value="${todayLocal()}" max="${todayLocal()}"></label>
    ${cmd("healthRead", "読込と確認", "Read and preview")}${cmd(
    "healthWrite",
    "この日の代表値を書き出す",
    "Export this day’s reading"
  )}
    </section><section class="panel options7"><h2>${lang("アプリのロック", "App lock")}</h2>
    <p>${lang(
      "端末の認証を使います。解除にはFace ID、Touch IDまたは端末のパスコードが必要です。ロックしても書き出したファイルは保護されません。",
      "Requires device authentication with Face ID, Touch ID or passcode. Does not protect exported files."
    )}</p>
    <label>${lang("再認証", "Lock again")}<select id="lock7" disabled>
      ${[
        [-1, "オフ", "Off"],
        [0, "すぐに", "Immediately"],
        [60, "1分後", "After 1 minute"],
        [300, "5分後", "After 5 minutes"],
      ]
        .map(([n, j, e]) => renderOption(n, -1, lang(j, e)))
        .join("")}
    </select></label></section>`;
}
function bindDevice() {
  const lock = app.querySelector("#lock7");
  if (lock)
    RainbowDevice.lockState()
      .then((x) => {
        lock.value = String(x.enabled ? x.delay : -1);
        lock.disabled = false;
        lock.onchange = async () => {
          if (sampleReadonly()) return;
          lock.disabled = true;
          try {
            const delay = +lock.value;
            await RainbowDevice.setLock({ enabled: delay >= 0, delay: Math.max(0, delay) });
            setStatus(t("settings.saved"));
          } catch {
            setStatus(
              lang("認証できず、設定を維持しました。", "Authentication cancelled. Lock unchanged."),
              "error"
            );
          }
        };
      })
      .catch(() => (lock.disabled = true));
  app
    .querySelector("#deviceSettings")
    ?.addEventListener("click", () =>
      RainbowDevice.openSettings().catch(() => setStatus(t("reminder.failed"), "error"))
    );
  app.querySelector("#testReminder")?.addEventListener("click", async (e) => {
    e.target.disabled = true;
    try {
      const permission = await LocalNotifications.requestPermissions();
      if (permission.display !== "granted") return setStatus(t("status.permissionDenied"), "error");
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 90500,
            title: lang("テスト通知", "Test reminder"),
            body: lang("通知の確認です。", "Notification check."),
            schedule: { at: new Date(Date.now() + 10000) },
          },
        ],
      });
      setStatus(lang("10秒後のテスト通知を1件予約しました。", "Test reminder scheduled in 10 seconds."));
    } catch {
      setStatus(t("reminder.failed"), "error");
    }
  });
  const img = app.querySelector("#ocrImage");
  if (!img) return;
  const undo = app.querySelector("#restoreImage7");
  if (undo)
    undo.onclick = () => {
      const original = oldImage;
      oldImage = "";
      void readPhoto(original, state.form.imageName);
    };
  app.querySelector("#saveArea7")?.addEventListener("click", () => {
    const name = app.querySelector("#cropName").value.trim();
    if (!name || !recentRect) return;
    const { x, y, width, height } = recentRect;
    optionSave({
      areas: [{ name, x, y, width, height }, ...(state.settings.areas || []).filter((a) => a.name !== name)].slice(
        0,
        10
      ),
    });
  });
  app
    .querySelectorAll("[data-area7]")
    .forEach((b) => (b.onclick = () => transformPhoto(state.settings.areas[+b.dataset.area7])));
  const overlay = app.querySelector("#ocrBox");
  let origin;
  const at = (e) => {
    const box = img.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)),
      Math.max(0, Math.min(1, (e.clientY - box.top) / box.height)),
    ];
  };
  img.onpointerdown = (e) => {
    e.preventDefault();
    origin = at(e);
    img.setPointerCapture(e.pointerId);
  };
  img.onpointermove = (e) => {
    if (!origin) return;
    const [x, y] = at(e);
    const rect = {
      x: Math.min(origin[0], x),
      y: Math.min(origin[1], y),
      width: Math.abs(origin[0] - x),
      height: Math.abs(origin[1] - y),
    };
    overlay.style.cssText = boxStyle(rect);
    overlay.hidden = false;
  };
  img.onpointercancel = () => {
    origin = null;
    render();
  };
  img.onpointerup = (e) => {
    if (!origin) return;
    const [x, y] = at(e),
      [a, b] = origin;
    origin = null;
    if (Math.abs(a - x) < 0.03 || Math.abs(b - y) < 0.03) return render();
    void transformPhoto({ x: Math.min(a, x), y: Math.min(b, y), width: Math.abs(x - a), height: Math.abs(y - b) });
  };
  app.querySelector("#rotate7").onclick = () => transformPhoto(null);
}
function boxStyle(b) {
  return `left:${100 * b.x}%;top:${100 * b.y}%;width:${100 * b.width}%;height:${100 * b.height}%`;
}
async function transformPhoto(rect) {
  const img = app.querySelector("#ocrImage");
  if (!img?.naturalWidth) return;
  const token = ++photoSession;
  const { naturalWidth: w, naturalHeight: h } = img;
  const scale = Math.min(1, 1600 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((rect ? rect.width * w : h) * scale));
  canvas.height = Math.max(1, Math.round((rect ? rect.height * h : w) * scale));
  const ctx = canvas.getContext("2d");
  if (rect)
    ctx.drawImage(img, rect.x * w, rect.y * h, rect.width * w, rect.height * h, 0, 0, canvas.width, canvas.height);
  else {
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, 0, 0, canvas.height, canvas.width);
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
  if (token !== photoSession) return;
  if (!blob) return setStatus(t("status.photoNoDetection"), "error");
  recentRect = rect;
  await readPhoto(URL.createObjectURL(blob), state.form.imageName, blob, true);
}

function dailyReadings(day) {
  const r = state.records.find((row) => row.dt === day);
  if (!r) return;
  const am = r.period === "pm" ? r.alternate : r;
  const pm = r.period === "pm" ? r : r.alternate;
  const fields = (k, name, row) => `<fieldset><legend>${name}</legend>
    <label>kg<input inputmode="decimal" name="${k}Weight" value="${escapeAttr(row?.wt)}"></label>
    <label>${t("bodyFat.label")}<input inputmode="decimal" name="${k}Fat" value="${escapeAttr(row?.bf)}"></label>
    <label>${t("entry.note")}<textarea name="${k}Note" maxlength="100">${escapeAttr(row?.note)}</textarea></label>
    ${
      row
        ? `<label class="toggle7"><input type="checkbox" name="${k}Delete">${lang(
            "この測定だけ削除",
            "Remove only this reading"
          )}</label>`
        : ""
    }
    <label class="toggle7"><input type="radio" name="main" value="${k}" ${
    k === (r.period || "am") ? "checked" : ""
  }>${lang("グラフと集計の代表値", "Use for charts and totals")}</label></fieldset>`;
  openSheet(
    day,
    `<p>${lang(
      "時刻未設定の記録は朝欄に表示します。グラフと集計に使う代表値を日付ごとに1件選びます。CSV・Excelには朝と夜の両方を書き出します。",
      "Unassigned entries start in the morning field. Choose one daily reading for charts and totals. CSV and Excel include both."
    )}</p>` +
      fields("am", lang("朝", "Morning"), am) +
      fields("pm", lang("夜", "Evening"), pm),
    t("records.update"),
    (data) => {
      if (!state.records.includes(r)) return t("status.storageError");
      const readings = {};
      for (const [k, old] of [
        ["am", am],
        ["pm", pm],
      ]) {
        if (data.has(k + "Delete")) continue;
        const raw = data.get(k + "Weight"),
          note = data.get(k + "Note"),
          bf = data.get(k + "Fat");
        if (!raw && !old && !note && !bf) continue;
        const weight = validateWeight(raw),
          fat = validateBodyFat(bf);
        if (!weight.valid || !fat.valid) return t(weight.error || fat.error);
        const same = old?.wt === weight.weight;
        readings[k] = {
          wt: weight.weight,
          bf: fat.bodyFat,
          note,
          source: same ? old.source : "manual",
          bmi: same ? old.bmi : calculateBMI(weight.weight, heightFor(day)),
          imageName: same ? old.imageName : "",
          createdAt: old?.createdAt ?? null,
        };
      }
      const main = data.get("main");
      if (!readings[main])
        return lang("残す測定を代表値にしてください。", "Select a remaining reading as the daily value.");
      if (
        (data.has("amDelete") || data.has("pmDelete")) &&
        !confirm(lang("指定した測定を削除しますか？", "Remove the selected reading?"))
      )
        return t("camera.cancel");
      const next = {
        ...r,
        ...readings[main],
        period: main,
        alternate: readings[main === "am" ? "pm" : "am"] ?? null,
      };
      delete next.versions;
      if (!commitRecords(state.records.map((row) => (row === r ? revision(r, next) : row))))
        return t("status.storageError");
      showUndoSnackbar(t("records.updated"));
    }
  );
}
function trashPanel() {
  const trash = (state.transfer.trash || []).filter((item) => item.expires > todayLocal());
  return `<details class="options7"><summary>${lang("削除済みの記録", "Recently deleted")} (${
    trash.length
  })</summary>
  ${flag("keepTrash", "削除した記録を7日間保管", "Keep deleted entries for seven days")}
  <p class="helper">${lang(
    "期限を過ぎた記録は次回起動時に消去します。設定をオフにしても保管中の分は期限まで残ります。",
    "Expired items are removed at next launch. Turning this off does not erase previously retained items."
  )}</p>
  ${trash
    .map(
      (item) => `<p>${escapeAttr(detailsText(item.row))} · ${lang("期限", "Expires")} ${escapeAttr(item.expires)}
  <button class="chip" type="button" data-recover="${state.transfer.trash.indexOf(item)}">${lang(
        "復元",
        "Restore"
      )}</button></p>`
    )
    .join("")}
  ${trash.length ? cmd("emptyTrash", "保管分を完全消去", "Permanently delete retained records") : ""}</details>`;
}
function removeWithTrash(next) {
  if (!state.settings.keepTrash) return commitRecords(next);
  const keep = new Set(next.map((r) => r.dt));
  const removed = state.records
    .filter((r) => !keep.has(r.dt))
    .map((row) => ({ row, expires: shift(todayLocal(), 7) }));
  return commitRecords(next, null, null, {
    ...state.transfer,
    trash: [...removed, ...(state.transfer.trash || [])],
  });
}
function removeExpired() {
  const trash = state.transfer.trash;
  if (!Array.isArray(trash)) return;
  const keep = trash.filter((item) => item.expires > todayLocal());
  if (keep.length !== trash.length) updateTransfer({ trash: keep });
}

function bindPairedReport() {
  const section = app.querySelector("#pairedReport");
  if (!section) return;
  const period = section.querySelector("select");
  const summary = section.querySelector("[role=status]");
  const shortcuts = section.querySelector("[data-pair-shortcuts]");
  const list = section.querySelector("[data-pair-list]");
  const more = section.querySelector("[data-more-pairs]");
  const am = lang("朝", "AM");
  const pm = lang("夜", "PM");
  const dayCount = (n) => lang(n + "日", n + (n === 1 ? " day" : " days"));
  const pageSize = 7;
  let pairs = [], shown = 0;

  function appendPage() {
    const next = pairs.slice(shown, shown + pageSize);
    const nextHTML = next.map((row) => `
      <li><button type="button" data-review-day="${row.dt}">
        <span>${escapeAttr(displayDate(row.dt))}</span>
        <strong>${signedWeight(row.delta)}</strong>
        <span>${am} ${formatWeight(row.am)} · ${pm} ${formatWeight(row.pm)}</span>
      </button></li>`).join("");
    list.insertAdjacentHTML("beforeend", nextHTML);
    if (shown) list.children[shown]?.firstElementChild.focus({ preventScroll: true });
    shown += next.length;
    more.hidden = shown >= pairs.length;
    more.textContent = lang("さらに表示", "Show more") + ` (${shown}/${pairs.length})`;
  }

  function update() {
    list.replaceChildren();
    shortcuts.replaceChildren();
    more.hidden = true;
    shown = 0;
    pairs = [];
    if (!section.open) {
      summary.replaceChildren();
      return;
    }
    const report = pairedReadingReport(state.records, todayLocal(), period.value);
    const { from, to, means, excluded } = report;
    pairs = report.pairs;
    const dates = from ? `${from} – ${to}` : lang(`${to} までの全期間`, `All dates through ${to}`);
    const labels = readingLabels();
    for (const key of ["amOnly", "pmOnly", "unassigned"]) {
      if (!report[key]) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.textContent = labels[key] + " " + dayCount(report[key]);
      button.setAttribute("aria-label", lang("履歴で見る ", "Show in Records ") + button.textContent);
      button.onclick = () => showHistoryRange(from, to, key);
      shortcuts.append(button);
    }
    summary.innerHTML = `
      <p class="helper">${dates}</p>
      ${means ? `
        <div class="pair-stats">
          <span>${lang("平均差（夜 − 朝）", "Mean difference (PM − AM)")} · ${dayCount(pairs.length)}</span>
          <strong>${signedWeight(means.delta)}</strong>
          <span>${lang("朝の平均", "AM mean")} ${formatWeight(means.am)}</span>
          <span>${lang("夜の平均", "PM mean")} ${formatWeight(means.pm)}</span>
        </div>` : `<p>${lang("この期間に朝と夜の両方を記録した日はありません。", "No days with both readings in this period.")}</p>`}
      ${excluded ? `<p class="helper">${lang("重複・無効で除外", "Duplicate or invalid")} ${dayCount(excluded)}</p>` : ""}`;
    if (pairs.length) appendPage();
  }

  section.ontoggle = update;
  period.onchange = update;
  more.onclick = appendPage;
  list.onclick = (event) => {
    const day = event.target.closest("[data-review-day]")?.dataset.reviewDay;
    if (day) showHistoryDay(day);
  };
}

function reportMenu() {
  if (!state.records.length) return "";
  return `<section class="panel options7"><h2>${lang("振り返り", "Review")}</h2>
    <p class="helper">${lang(
      "全記録を集計 · 日付を押すと履歴へ移動します。",
      "All records. Tap a date to open history."
    )}</p>
    ${cmd("rest7", "休みの予定と継続記録", "Planned rest and streaks")}${cmd(
    "periods",
    "2期間の比較・横ばいの検索",
    "Compare intervals and find stable periods"
  )}
    ${cmd("recap", "期間のまとめ・週メモ", "Period summary and weekly notes")}
    <details id="pairedReport">
      <summary>${lang("朝と夜の体重を比べる", "Compare morning and evening readings")}</summary>
      <label>${lang("集計期間", "Time range")}
        <select>${["7", "30", "90", "all"].map((key) => renderOption(key, "30", t("chart.period." + key))).join("")}</select>
      </label>
      <p class="helper">${lang(
        "朝と夜の記録がそろった日だけを集計します。履歴の「朝・夜」で入力できます。",
        "Only days with both readings count. Use AM / PM in Records to enter them."
      )}</p>
      <div role="status" aria-atomic="true"></div>
      <div data-pair-shortcuts></div>
      <ul data-pair-list aria-label="${lang("日別の差（夜 − 朝）", "Daily difference (PM − AM)")}"></ul>
      <button type="button" class="chip" data-more-pairs hidden></button>
    </details>
    ${[
      ["details", "測定時刻・目標・平均の交差", "Time, goals and crossings"],
      ["month", "月・四半期・年別", "Months and quarters"],
      ["week", "週・曜日", "Weeks and weekdays"],
      ["changes", "変化量とばらつき", "Changes and variation"],
      ["notes", "メモ・タグ・入力時刻", "Notes, tags and times"],
      ["habits", "継続と節目", "Habits and milestones"],
    ]
      .map(([k, j, e]) => `<details data-report="${k}"><summary>${lang(j, e)}</summary><div></div></details>`)
      .join("")}
  </section>`;
}
function bindReports() {
  bindPairedReport();
  app.querySelectorAll("[data-report]").forEach(
    (el) =>
      (el.ontoggle = () => {
        const where = el.lastElementChild;
        if (!el.open) {
          where.replaceChildren();
          return;
        }
        const tables = reportTables(
          state.records,
          el.dataset.report,
          todayLocal(),
          lang,
          (i) => t("day." + i),
          state.settings
        );
        const available = new Set(state.records.map((r) => r.dt));
        const cell = (x) =>
          available.has(x)
            ? `<button type="button" class="chip" data-review-day="${x}">${x}</button>`
            : escapeAttr(x);
        where.innerHTML =
          tables
            .map(
              ({ title, labels, data }) => `<div class="scroll7"><table>
      <caption>${escapeAttr(title)}</caption>
      <thead><tr>${labels.map((k) => `<th scope="col">${escapeAttr(k)}</th>`).join("")}</tr></thead>
      <tbody>${data.map((row) => `<tr>${row.map((v) => `<td>${cell(v)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`
            )
            .join("") || `<p>${t("summary.noData")}</p>`;
        if (el.dataset.report === "month") {
          const months = splitHistory(state.records);
          const maximum = Math.max(...months.map((m) => m.avg));
          where.insertAdjacentHTML(
            "afterbegin",
            `<details><summary>${lang("月平均と範囲", "Monthly means and ranges")}</summary>${months
              .map(
                (m) =>
                  `<p>${m.month} · ${m.avg} kg <meter max="${maximum}" value="${m.avg}"></meter> ${m.min} – ${m.max}</p>`
              )
              .join("")}</details>`
          );
        }
        if (el.dataset.report === "habits") {
          const timeline = where.querySelector("table"),
            years = [...new Set(state.records.map((r) => r.dt.slice(0, 4)))];
          timeline.insertAdjacentHTML(
            "beforebegin",
            `<label>${lang("節目の年", "Year")}<select>${renderOption("", "", lang("すべて", "All"))}${years
              .map((y) => renderOption(y, "", y))
              .join("")}</select></label>`
          );
          where.querySelector("select").onchange = (e) =>
            timeline
              .querySelectorAll("tbody tr")
              .forEach((tr) => (tr.hidden = !tr.cells[1].textContent.startsWith(e.target.value)));
        }
        if (el.dataset.report === "changes") {
          const bins = [...where.querySelectorAll("table")].filter((table) =>
            table.caption.textContent.startsWith(lang("体重分布", "Distribution"))
          );
          if (bins.length === 2) {
            bins[1].hidden = true;
            const button = document.createElement("button");
            button.type = "button";
            button.className = "chip";
            button.textContent = "0.5 ↔ 1 kg";
            bins[0].before(button);
            button.onclick = () => bins.forEach((table) => (table.hidden = !table.hidden));
          }
        }
        if (el.dataset.report === "notes") where.insertAdjacentHTML("beforeend", renderRecordingTime());
        if (el.dataset.report === "changes") where.insertAdjacentHTML("beforeend", renderDataHealth());
        where.onclick = (e) => {
          if (e.target.dataset.reviewDay) showHistoryDay(e.target.dataset.reviewDay);
        };
      })
  );
}
function previewTheme() {
  const old = document.body.dataset.theme;
  openSheet(
    lang("配色プレビュー", "Theme preview"),
    `<select id="previewTheme">${THEME_LIST.map(({ id }) => renderOption(id, old, t("settings.theme." + id))).join(
      ""
    )}</select>
  <div class="panel">${lang("文字の見え方", "Text preview")} · 65.0 kg
  ${miniLine([{ wt: 66 }, { wt: 65 }, { wt: 65.5 }, { wt: 65 }], "wt", t("section.chart"))}</div>`,
    lang("適用", "Apply"),
    () => {
      const theme = document.querySelector("#previewTheme").value;
      if (!optionSave({ theme, autoTheme: false })) return t("status.storageError");
    }
  );
  const select = document.querySelector("#previewTheme");
  select.onchange = () => (document.body.dataset.theme = select.value);
  const watch = new MutationObserver(() => {
    if (select.isConnected) return;
    document.body.dataset.theme = state.settings.theme;
    applySystemTheme();
    watch.disconnect();
  });
  watch.observe(document.body, { childList: true });
}

function homeReview() {
  const rows = state.records,
    last = rows.at(-1),
    prev = rows.at(-2),
    today = todayLocal();
  const week = new Map(rows.slice(-7).map((r) => [r.dt, r.wt]));
  const goal =
    state.settings.logOnly || state.settings.noGoal ? null : validateWeight(state.settings.goalWeight).weight;
  const cm = Number(state.profile.heightCm);
  const missing = lang("未計測", "No reading");
  return `<details class="options7"><summary>${lang("記録の概要", "Overview")} · ${recordCount(
    rows.length
  )}</summary>
    <p>${last ? last.dt + " · " + formatWeight(last.wt) : missing} · ± ${
    prev ? signedWeight(last.wt - prev.wt) : missing
  }</p>
    ${Array.from({ length: 7 }, (_, i) => {
      const date = shift(today, i - 6),
        w = week.get(date);
      return `<div>${date} · ${w ? formatWeight(w) : missing} ${
        w ? `<meter max="${Math.max(...week.values())}" value="${w}"></meter>` : ""
      }</div>`;
    }).join("")}
    ${
      cm && !state.settings.logOnly
        ? `<p>BMI × (${cm} cm / 100)² · ${[18.5, 25, 30]
            .map((k) => k + " → " + (k * (cm / 100) ** 2).toFixed(2) + "kg")
            .join(" / ")}</p>`
        : ""
    }
    ${
      goal && last
        ? `<p>${last.wt}kg → ${Number(goal)}kg · ${signedWeight(goal - last.wt)} · ${
            goal === last.wt
              ? lang("同じ", "Equal")
              : goal > last.wt
              ? lang("増量方向", "Higher")
              : lang("減量方向", "Lower")
          }</p>`
        : ""
    }
    ${last && !state.settings.logOnly ? cmd("plans", "目標案と期限を試算", "Compare goal scenarios") : ""}
  </details>`;
}
function comparePlans() {
  const today = todayLocal(),
    weight = state.records.at(-1).wt;
  openSheet(
    lang("目標案の比較", "Compare goals"),
    `<p>${weight} kg · ${lang(
      "今日からの単純計算です。予測や推奨ではありません。保存されません。",
      "Arithmetic from today only. No prediction or recommendation. Not saved."
    )}</p>${["A", "B"]
      .map(
        (k) =>
          `<fieldset><legend>${k}</legend><label>kg<input type="number" step=".01" min="20" max="300"></label><label>${lang(
            "期限",
            "Deadline"
          )}<input type="date" min="${shift(today, 1)}"></label><output></output></fieldset>`
      )
      .join("")}`,
    lang("閉じる", "Close"),
    () => {}
  );
  document.querySelectorAll("dialog fieldset").forEach(
    (f) =>
      (f.oninput = () => {
        const [target, end] = f.querySelectorAll("input"),
          days = daysBetween(today, end.value),
          difference = +target.value - weight;
        f.querySelector("output").textContent =
          target.value && target.validity.valid && days > 0
            ? signedWeight(difference) +
              " / " +
              days +
              t("sht.days") +
              " · " +
              (difference / days).toFixed(3) +
              " kg/" +
              lang("日", "day")
            : "—";
      })
  );
}
function calendarTools() {
  const months = splitHistory(state.records).reverse();
  if (!months.length) return "";
  return `<details class="options7"><summary>${lang(
    "記録のある月・画像保存",
    "Recorded months and images"
  )}</summary>
    ${[...groups(months, (r) => r.month.slice(0, 4))]
      .map(
        ([year, list]) =>
          `<details><summary>${year}</summary>${list
            .map(
              (m) =>
                `<button type="button" class="chip" data-month7="${m.month}">${m.month} · ${recordCount(
                  m.n
                )}</button>`
            )
            .join("")}</details>`
      )
      .join("")}
    ${cmd("monthPNG", "この月の記録日を画像保存（体重なし）", "Save month without weight")}
    ${cmd("yearPNG", "この年の記録日を画像保存（体重なし）", "Save year without weight")}
    ${flag("tagColors", "先頭のタグで色分け・個数表示", "Color by first tag and show count")}
  </details>`;
}
function calendarImage(yearly) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  const recorded = new Set(state.records.map((r) => r.dt));
  canvas.width = yearly ? 1404 : 468;
  canvas.height = yearly ? 1760 : 440;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.font = "bold 22px system-ui";
  for (let i = 0; i < (yearly ? 12 : 1); i++) {
    const m = yearly ? i : calendarMonth,
      month = calendarYear + "-" + String(m + 1).padStart(2, "0");
    const x = (i % 3) * 468 + 42,
      y = Math.floor(i / 3) * 440 + 42,
      start = +!!state.settings.mondayFirst;
    ctx.fillStyle = "#223145";
    ctx.fillText(month, x + 192, y);
    for (let j = 0; j < 7; j++) ctx.fillText(t("day." + ((j + start) % 7)), x + j * 64, y + 46, 60);
    const offset = (new Date(calendarYear, m, 1).getDay() + 7 - start) % 7;
    for (let d = 1; d <= new Date(calendarYear, m + 1, 0).getDate(); d++) {
      const pos = offset + d - 1,
        left = x + (pos % 7) * 64,
        top = y + 96 + Math.floor(pos / 7) * 54;
      const hit = recorded.has(month + "-" + String(d).padStart(2, "0"));
      ctx.fillStyle = hit ? "#3844ab" : "#eeeeff";
      ctx.fillRect(left - 27, top - 32, 54, 46);
      ctx.fillStyle = hit ? "#fff" : "#333";
      ctx.fillText(d, left, top);
    }
  }
  canvas.toBlob((blob) => {
    if (blob)
      downloadFile(blob, "calendar.png", "image/png").catch((e) => {
        if (e.name !== "AbortError") setStatus(t("share.error"), "error");
      });
  });
}
function bindExtras() {
  const on = (key, fn) => {
    const button = app.querySelector(`[data-do="${key}"]`);
    if (button) button.onclick = fn;
  };
  on("snooze7", async () => {
    if (savingReminder) return;
    const s = state.settings,
      at = new Date(Date.now() + 1800000);
    const day = (d) =>
      Number.isFinite(s.fixedOffset)
        ? new Date(d.getTime() - s.fixedOffset * 60000).toISOString().slice(0, 10)
        : [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join(
            "-"
          );
    const prefs = { ...s, snoozeDay: day(at), snoozeAt: at.toISOString() };
    if (
      day(at) !== day(new Date()) ||
      upcoming(s.reminderTime, {
        ...prefs,
        recorded: state.records.at(-1)?.dt === todayLocal(),
      })[0]?.at.getTime() !== at.getTime()
    )
      return setStatus(lang("今日は予約できません。", "No eligible slot today."), "error");
    savingReminder = true;
    try {
      await queueReminder(true, s.reminderTime, s.skipRecorded, false, prefs);
      if (!optionSave({ snoozeDay: prefs.snoozeDay, snoozeAt: prefs.snoozeAt }, false)) throw Error("storage");
    } catch {
      await restoreReminder().catch(() => {});
      setStatus(t("reminder.failed"), "error");
    } finally {
      savingReminder = false;
      render();
    }
  });
  on("protected7", () => {
    openSheet(
      lang("暗号化して保存", "Export protected JSON"),
      `<label>${lang(
        "パスフレーズ（12文字以上）",
        "Passphrase (12 or more characters)"
      )}<input required type="password" autocomplete="new-password" name="phrase" minlength="12"></label><label>${lang(
        "もう一度入力",
        "Repeat"
      )}<input required type="password" name="repeat" autocomplete="new-password"></label>`,
      lang("保存", "Save"),
      (fields) => {
        if (fields.get("phrase") !== fields.get("repeat")) return lang("入力が一致しません", "Values must match");
        void exportData(fields.get("phrase"));
      }
    );
  });
  app.querySelectorAll("[data-diff7]").forEach(
    (b) =>
      (b.onclick = () => {
        const entries = state.transfer.log[+b.dataset.diff7].result;
        const existing = new Set(state.records.map((r) => r.dt));
        openSheet(
          lang("取込結果", "Import result"),
          [lang("追加", "Added"), lang("置換", "Replaced"), lang("維持", "Kept")]
            .map((name, i) => {
              const dates = entries
                .filter((v) => Array.isArray(v) && v[1] === i && isValidISODate(v[0]))
                .map((v) => v[0]);
              return `<details><summary>${name} · ${dates.length}</summary>${dates
                .map(
                  (d) =>
                    `<button class="chip" type="button" data-jump7="${d}" ${
                      existing.has(d) ? "" : "disabled"
                    }>${d}</button>`
                )
                .join("")}</details>`;
            })
            .join(""),
          lang("閉じる", "Close"),
          () => {}
        );
        document.querySelectorAll("dialog [data-jump7]").forEach(
          (el) =>
            (el.onclick = () => {
              document.querySelector("dialog [data-cancel]").click();
              showHistoryDay(el.dataset.jump7);
            })
        );
      })
  );
  on("snapshot7", () => {
    const copies = state.transfer.copies || [];
    if (!state.records.length) return setStatus(t("records.empty"), "error");
    if (copies.length >= Number(state.settings.copyLimit || 1))
      return setStatus(
        lang("上限です。不要な控えを選んで削除してください。", "Limit reached. Delete an unwanted copy first."),
        "error"
      );
    if (!updateTransfer({ copies: [backupPayload(state, "records"), ...copies] }))
      return setStatus(t("status.storageError"), "error");
    render();
  });
  app.querySelectorAll("[data-copy7]").forEach(
    (b) =>
      (b.onclick = () => {
        const entry = state.transfer.copies[+b.dataset.copy7];
        if (inspectBackup(entry) !== "ok") return setStatus(t("import.invalid"), "error");
        previewImport(entry.records, [], undefined, undefined, "JSON");
      })
  );
  app.querySelectorAll("[data-remove-copy]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!confirm(lang("選んだ控えを削除しますか？", "Delete this local copy?"))) return;
        if (!updateTransfer({ copies: state.transfer.copies.filter((_, i) => i !== +b.dataset.removeCopy) }))
          return setStatus(t("status.storageError"), "error");
        render();
      })
  );
  bindFiles7(on);
  on("plans", comparePlans);
  on("periods", openIntervals);
  on("recap", openRecap);
  on("monthPNG", () => calendarImage(false));
  on("yearPNG", () => calendarImage(true));
  app.querySelectorAll("[data-month7]").forEach(
    (b) =>
      (b.onclick = () => {
        const [year, month] = b.dataset.month7.split("-");
        calendarYear = +year;
        calendarMonth = +month - 1;
        render();
      })
  );
  const yearFrom = app.querySelector("#yearFrom");
  if (yearFrom)
    yearFrom.onchange = () => {
      if (!yearFrom.value) return;
      recordDateFrom = yearFrom.value + "-01";
      recordDateTo = shift(+yearFrom.value.slice(0, 4) + 1 + recordDateFrom.slice(4), -1);
      pageIndex = 0;
      render();
    };
  on("tagNotes", () => {
    if (!extraFilters.tagQuery?.trim())
      return setStatus(lang("タグを指定してください。", "Specify a tag."), "error");
    const text = matchingRecords()
      .map((r) => r.dt + "\t" + (r.note || ""))
      .join("\n");
    if (!text) return setStatus(t("records.noMatch"), "error");
    openSheet(
      lang("日付とメモのみ", "Dates and notes only"),
      `<textarea readonly rows="8">${escapeAttr(text)}</textarea>`,
      lang("保存", "Save"),
      () => {
        downloadFile(text, "notes.txt", "text/plain").catch(() => setStatus(t("share.error"), "error"));
      }
    );
  });
}

function openIntervals() {
  const today = todayLocal();
  openSheet(
    lang("2期間の比較", "Compare two intervals"),
    `<fieldset id="interval7">
    ${["A", "B"]
      .map((k, i) => `<label>${k}<input type="date" max="${today}" value="${shift(today, -13 + 7 * i)}"></label>`)
      .join("")}
    <label>${lang("日数", "Days")}<input type="number" min="2" max="365" value="7"></label>
    <label>${lang(
      "最大変動幅",
      "Max spread"
    )} kg<input type="number" step=".01" min="0" value="0.5"></label></fieldset>
    <div id="intervalResult" aria-live="polite"></div>`,
    lang("閉じる", "Close"),
    () => {}
  );
  const box = document.querySelector("#interval7"),
    result = document.querySelector("#intervalResult");
  box.onchange = () => {
    const [a, b, n, limit] = Array.from(box.querySelectorAll("input"), (el) => el.value);
    if (!a || !b || !n || !limit || box.querySelector(":invalid")) {
      result.textContent = "—";
      return;
    }
    const ranges = periodComparison(state.records, a, b, +n);
    const stable = stableRanges(state.records, +n, +limit);
    result.innerHTML =
      (Math.abs(daysBetween(a, b)) < +n ? lang("期間が重なっています", "Intervals overlap") : "") +
      ranges
        .map(
          ({ from, to, count, mean, delta }) =>
            `<p>${from} → ${to} · ${recordCount(count)} · ${t("chart.avg")} ${mean ?? "—"} kg · Δ ${delta} kg</p>`
        )
        .join("") +
      `<details><summary>${lang("全記録のうち欠測がなく指定幅以内", "All complete intervals within spread")} · ${
        stable.length
      }</summary>${stable
        .map(([start, end, value]) => `<p>${start} → ${end} · ${value} kg</p>`)
        .join("")}</details>`;
  };
  box.onchange();
}
function openRecap() {
  const rows = matchingRecords(),
    months = groups(rows, (r) => r.dt.slice(0, 7)),
    weeks = groups(state.records, (r) => monday(r.dt));
  const notes = state.settings.weekNotes || {};
  openSheet(
    lang("振り返り", "Review"),
    `<label>${lang("履歴の絞り込み範囲", "History selection")}<select id="recapPeriod">${renderOption(
      "",
      "",
      lang("全期間", "Full range")
    )}${[...months.keys()]
      .reverse()
      .map((m) => renderOption(m, "", m))
      .join("")}</select></label>
    <label>${lang("共有文（編集可）", "Editable summary")}<textarea id="recapText" rows="5"></textarea></label>
    <button class="chip" id="saveRecap" type="button">${lang("テキストを保存", "Save text")}</button>
    <hr><label>${lang("週の開始日（月曜）", "Week starting Monday")}<select id="week7" name="week">${[
      ...weeks.keys(),
    ]
      .reverse()
      .map((d) => renderOption(d, "", d))
      .join("")}</select></label>
    <p id="weekInfo"></p><label>${lang(
      "週メモ",
      "Week note"
    )}<textarea id="weeklyNote" name="note" maxlength="400"></textarea></label>`,
    lang("週メモを保存", "Save week note"),
    (fields) => {
      const next = { ...notes },
        day = fields.get("week"),
        text = fields.get("note").trim();
      if (text) next[day] = text;
      else delete next[day];
      if (!optionSave({ weekNotes: next }, false)) return t("status.storageError");
    }
  );
  const select = document.querySelector("#recapPeriod"),
    text = document.querySelector("#recapText"),
    week = document.querySelector("#week7"),
    note = document.querySelector("#weeklyNote");
  const summary = (list) =>
    list?.length
      ? `${list[0].dt} → ${list.at(-1).dt}\n${recordCount(list.length)} · ${list[0].wt} kg → ${
          list.at(-1).wt
        } kg\n${t("chart.avg")} ${avg(list.map((r) => r.wt))} kg`
      : "";
  select.onchange = () => (text.value = summary(select.value ? months.get(select.value) : rows));
  week.onchange = () => {
    note.value = notes[week.value] || "";
    document.querySelector("#weekInfo").textContent = summary(weeks.get(week.value));
  };
  document.querySelector("#saveRecap").onclick = () => {
    if (text.value)
      downloadFile(text.value, "summary.txt", "text/plain").catch(() => setStatus(t("share.error"), "error"));
  };
  select.onchange();
  week.onchange();
}

function previewDelimited(text, options, kind = "CSV") {
  const parse = (mapping) => {
    const data = parseCSVImport(text, { ...options, mapping });
    previewImport(data.records, data.errors, undefined, undefined, kind);
  };
  if (!app.querySelector("#mapColumns")?.checked) return parse();
  const header = parseCSVImport(text, { headerOnly: true });
  if (!Array.isArray(header) || header.length > 128) return setStatus(t("import.invalid"), "error");
  const previous = state.settings.columnPreset;
  const match = previous && JSON.stringify(previous.header) === JSON.stringify(header);
  const fields = ["date", "weight", "bmi", "bodyFat", "source", "note", "period", "daily"];
  const labels = fields.map((k) => k.toLowerCase());
  const all = header
    .map((h, i) => {
      const selected = match
        ? previous.mapping[i]
        : labels.find((v, j) => v === h.toLowerCase() || t("export.header." + fields[j]) === h);
      return `<label>${i + 1} · ${escapeAttr(h)}<select name="map">${renderOption(
        "-",
        selected,
        lang("無視", "Ignore")
      )}${labels
        .map((v, j) => renderOption(v, selected, t("export.header." + fields[j])))
        .join("")}</select></label>`;
    })
    .join("");
  openSheet(
    lang("列の対応", "Map columns"),
    (previous && !match ? lang("保存済みと見出しが異なります。", "Headers differ from the saved mapping.") : "") +
      all +
      `<label class="toggle7"><input name="save" type="checkbox">${lang(
        "見出しと対応を端末に保存",
        "Save headers and mapping locally"
      )}</label>`,
    lang("確認", "Preview"),
    (data) => {
      const mapping = data.getAll("map");
      if (
        !mapping.includes("date") ||
        !mapping.includes("weight") ||
        labels.some((v) => mapping.filter((x) => v === x).length > 1)
      )
        return t("import.invalid");
      options.headerPounds = /\(lb\)/i.test(header[mapping.indexOf("weight")]);
      if (data.has("save") && !optionSave({ columnPreset: { header, mapping } }, false))
        return t("status.storageError");
      queueMicrotask(() => parse(mapping));
    }
  );
}
function bindFiles7(on) {
  const book = app.querySelector("#book7"),
    multi = app.querySelector("#multi7");
  if (!book) return;
  book.onchange = async () => {
    const file = book.files[0];
    book.value = "";
    if (!file) return;
    const session = ++importSession;
    try {
      if (file.size > 16 * 1024 * 1024) throw Error("size");
      const { workbookSheets } = await import("./excel.js");
      const sheets = workbookSheets(await file.arrayBuffer());
      if (session !== importSession || !book.isConnected) return;
      if (!sheets.length) throw Error("empty");
      openSheet(
        lang("シートを選択", "Select worksheet"),
        `<select name="sheet" aria-label="Sheet">${sheets
          .map((s, i) => renderOption(i, 0, escapeAttr(s.name)))
          .join("")}</select>`,
        lang("確認", "Preview"),
        (data) => {
          try {
            const csv = sheets[+data.get("sheet")].csv();
            if (!csv) return t("import.empty");
            queueMicrotask(() => previewDelimited(csv, importOptions(), "Excel"));
          } catch {
            return t("import.invalid");
          }
        }
      );
    } catch {
      setStatus(t("import.invalid"), "error");
    }
  };
  multi.onchange = async () => {
    const files = Array.from(multi.files);
    multi.value = "";
    if (!files.length) return;
    const session = ++importSession;
    try {
      if (files.reduce((a, b) => a + b.size, 0) > 16 * 1024 * 1024) throw Error("size");
      const options = importOptions(),
        records = [],
        errors = [];
      for (const [i, file] of files.entries()) {
        const data = parseCSVImport(
          new TextDecoder(options.encoding, { fatal: true }).decode(await file.arrayBuffer()),
          options
        );
        records.push(...data.records);
        errors.push(...data.errors.map((s) => i + 1 + " " + s));
      }
      if (session === importSession && multi.isConnected)
        previewImport(records, errors, undefined, undefined, "CSV");
    } catch {
      setStatus(t("import.invalid"), "error");
    }
  };
  on("year7", () => {
    const years = groups(matchingRecords(), (r) => r.dt.slice(0, 4));
    if (!years.size) return setStatus(t("records.empty"), "error");
    openSheet(
      lang("年別・メモと写真名を含みます", "By year, including notes and filenames"),
      [...years]
        .map(
          ([year, list]) =>
            `<button type="button" data-year7="${year}" class="chip">${year} · ${recordCount(
              list.length
            )}</button>`
        )
        .join(""),
      lang("閉じる", "Close"),
      () => {}
    );
    document.querySelectorAll("[data-year7]").forEach(
      (el) =>
        (el.onclick = () => {
          const year = el.dataset.year7;
          downloadFile(
            JSON.stringify(backupPayload({ records: years.get(year) }, "records")),
            year + ".json",
            "application/json"
          ).catch(() => setStatus(t("export.error"), "error"));
        })
    );
  });
  on("presets7", () => {
    const presets = state.settings.filePresets || [];
    openSheet(
      lang("検索・出力設定", "Search and export presets"),
      `<label>${lang("名前", "Name")}<input name="title" required maxlength="32"></label>
      <label>${lang(
        "直近の日数（空欄で日付を固定）",
        "Rolling days (blank for fixed dates)"
      )}<input name="days" type="number" min="1" max="3650"></label>
      ${presets
        .map(
          (p, i) =>
            `<p>${escapeAttr(p.title)} <button type="button" class="chip" data-load7="${i}">${lang(
              "適用",
              "Apply"
            )}</button> <button type="button" class="chip" data-delete7="${i}">${lang(
              "削除",
              "Delete"
            )}</button></p>`
        )
        .join("")}`,
      lang("保存", "Save"),
      (data) => {
        const title = data.get("title").trim();
        if (!title || presets.some((p) => p.title === title))
          return lang("別の名前を入力してください", "Choose a different name");
        const preset = {
          title,
          days: +data.get("days"),
          from: recordDateFrom,
          to: recordDateTo,
          query: recordSearchQuery,
          filters: structuredClone(extraFilters),
          columns: Array.from(app.querySelectorAll("[data-column]:checked"), (el) => el.dataset.column),
          lang: app.querySelector("#fileLang").value,
          date: app.querySelector("#fileDate").value,
          newFirst: app.querySelector("#newFirst").checked,
          monthSheet: app.querySelector("#monthSheet").checked,
        };
        if (!optionSave({ filePresets: [...presets, preset] }, false)) return t("status.storageError");
      }
    );
    document.querySelectorAll("[data-delete7]").forEach(
      (b) =>
        (b.onclick = () => {
          if (optionSave({ filePresets: presets.filter((_, i) => i !== +b.dataset.delete7) }, false))
            document.querySelector("dialog [data-cancel]").click();
        })
    );
    document.querySelectorAll("[data-load7]").forEach(
      (b) =>
        (b.onclick = () => {
          const p = presets[+b.dataset.load7];
          document.querySelector("dialog [data-cancel]").click();
          recordDateFrom = p.days ? shift(todayLocal(), 1 - p.days) : p.from;
          recordDateTo = p.days ? todayLocal() : p.to;
          recordSearchQuery = p.query;
          extraFilters = structuredClone(p.filters);
          pageIndex = 0;
          render();
          app
            .querySelectorAll("[data-column]")
            .forEach((el) => (el.checked = p.columns.includes(el.dataset.column)));
          app.querySelector("#fileLang").value = p.lang;
          app.querySelector("#fileDate").value = p.date;
          for (const k of ["monthSheet", "newFirst"]) app.querySelector("#" + k).checked = p[k];
          app.querySelector("#file7").open = true;
        })
    );
  });
}

function tagOptions(all = false) {
  const base = [
    ...new Set([
      ...NOTE_TAGS,
      "beforeMeal",
      "clothed",
      ...String(state.settings.customTags || "")
        .split(/\s+/)
        .map((s) => s.replace(/^#/, ""))
        .filter(Boolean),
    ]),
  ];
  const prefs = state.settings.tagPrefs || [];
  return base
    .map((key, i) => {
      const p = prefs.find((x) => x.key === key);
      const name = NOTE_TAGS.includes(key)
        ? t("note.tag." + key)
        : key === "beforeMeal"
        ? lang("食前", "Before meal")
        : key === "clothed"
        ? lang("着衣", "Clothed")
        : "#" + key;
      return { key, label: p?.name || name, order: p?.order ?? i, hidden: p?.hidden, name: p?.name || "" };
    })
    .filter((x) => all || !x.hidden)
    .sort((a, b) => a.order - b.order);
}
function scaleOptions(selected, history = false) {
  const names = new Set([
    selected,
    ...String(state.settings.scales || "")
      .split(/\n/)
      .map((v) => v.trim().slice(0, 32)),
  ]);
  if (history) state.records.forEach((r) => names.add(r.scale));
  return (
    renderOption("", selected || "", "—") +
    [...names]
      .filter(Boolean)
      .map((k) => `<option value="${escapeAttr(k)}" ${k === selected ? "selected" : ""}>${escapeAttr(k)}</option>`)
      .join("")
  );
}
function displayDate(day) {
  const locale = state.settings.dateLocale;
  return ["en-US", "en-GB", "ja-JP"].includes(locale)
    ? new Date(day + "T12:00:00").toLocaleDateString(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
        weekday: "short",
      })
    : day + " (" + t("day." + new Date(day).getUTCDay()) + ")";
}
function releaseNotes(initial) {
  if (initial && (!state.records.length || state.settings.seenVersion === APP_VERSION)) return "";
  return `<details class="options7" ${initial ? "open" : ""}><summary>${lang(
    "変更点",
    "What's new"
  )} · ${APP_VERSION}</summary>
    <p>${lang(
      "履歴で朝と夜を分けて記録。グラフでは期間を指定し、体組成や週の記録を確認できます。設定でバックアップを保護できます。",
      "Save AM and PM from History. Choose graph dates, compare body composition and review weeks. Protect JSON backups in Settings."
    )}</p>
    ${initial ? cmd("seen7", "次回から閉じる", "Dismiss") : ""}</details>`;
}
function bindCustom() {
  bindFinishing();
  const layout = app.querySelector(".entry-layout");
  if (layout) {
    const first =
      state.settings.fieldFirst === "note"
        ? layout.querySelector("#entryNote")?.closest(".field")
        : state.settings.fieldFirst === "date"
        ? layout.querySelector(".input-grid")
        : null;
    if (first) layout.prepend(first);
  }
  const seen = app.querySelector("[data-do=seen7]");
  if (seen) {
    seen.onclick = () => optionSave({ seenVersion: APP_VERSION });
    if (!document.hidden && !state.settings.hideNumbers && !state.settings.simpleHome && !blocked && !conflict) {
      const timer = setTimeout(() => {
        if (seen.isConnected) optionSave({ seenVersion: APP_VERSION }, false);
      }, 4000);
      seen.closest("details").ontoggle = (e) => {
        if (!e.target.open) {
          clearTimeout(timer);
          optionSave({ seenVersion: APP_VERSION }, false);
        }
      };
    }
  }
  const pref = app.querySelector("[data-do=tagPrefs]");
  if (pref)
    pref.onclick = () => {
      const items = tagOptions(true);
      openSheet(
        lang("タグの表示名と順序", "Tag labels and order"),
        items
          .map(
            (p, i) => `<fieldset><legend>${escapeAttr("#" + p.key)}</legend>
    <label>${lang("表示名", "Label")}<input maxlength="30" name="tag${i}" value="${escapeAttr(p.name)}"></label>
    <label>${lang("順番", "Order")}<input type="number" name="order${i}" min="0" value="${+p.order}"></label>
    <label class="toggle7"><input type="checkbox" name="hide${i}" ${p.hidden ? "checked" : ""}>${lang(
              "候補から外す",
              "Hide suggestion"
            )}</label></fieldset>`
          )
          .join(""),
        lang("保存", "Save"),
        (fields) => {
          const tagPrefs = items.map((x, i) => ({
            key: x.key,
            order: +fields.get("order" + i),
            name: fields.get("tag" + i).trim(),
            hidden: fields.has("hide" + i),
          }));
          if (!optionSave({ tagPrefs })) return t("status.storageError");
        }
      );
    };
  app.querySelectorAll("[data-tag-filter]").forEach(
    (el) =>
      (el.onclick = () => {
        const field = app.querySelector('[data-filter="tagQuery"]');
        const list = new Set(field.value.split(/\s+/).filter(Boolean)),
          key = "#" + el.dataset.tagFilter;
        list[list.has(key) ? "delete" : "add"](key);
        field.value = [...list].join(" ");
        field.dispatchEvent(new Event("input", { bubbles: true }));
      })
  );
}

function priorRange(rows) {
  if (!state.settings.showBand7 || !rows.length) return null;
  const from = shift(rows[0].dt, -30),
    to = shift(rows[0].dt, -1);
  const values = state.records.filter((r) => r.dt >= from && r.dt <= to).map((r) => r.wt);
  return values.length ? { from, to, low: Math.min(...values), high: Math.max(...values) } : null;
}
function weeklyCalendar() {
  const first = state.settings.mondayFirst ? monday(weekFocus) : shift(monday(shift(weekFocus, 1)), -1);
  return `<div class="options7" id="weekCalendar7"><div class="range-actions">${cmd(
    "weekBack",
    "← 前の週",
    "← Previous week"
  )}${cmd("weekNext", "次の週 →", "Next week →")}</div>
  ${Array.from({ length: 7 }, (_, i) => {
    const d = shift(first, i),
      row = state.records.find((r) => r.dt === d);
    return `<p><button class="chip" type="button" data-day="${d}" ${
      d > todayLocal() ? "disabled" : ""
    }>${displayDate(d)} · ${row ? formatWeight(row.wt) : "—"}</button></p>`;
  }).join("")}</div>`;
}
function heightFor(date, history = state.settings.heights || [], fallback = state.profile.heightCm) {
  return history.filter((item) => item.dt <= date).at(-1)?.cm ?? fallback;
}
function editEvents() {
  const items = state.settings.events7 || [];
  openSheet(
    lang("出来事の縦線", "Event markers"),
    `<p>${lang(
      "空欄で削除。名前は共有画像にも表示されます。",
      "Clear a name to delete it. Labels appear in shared charts."
    )}</p>
    ${[...items, { dt: todayLocal(), name: "" }]
      .map(
        (item, i) =>
          `<fieldset><legend>${i + 1}</legend><label>${t(
            "entry.date"
          )}<input type="date" name="date" value="${escapeAttr(
            item.dt
          )}" required max="${todayLocal()}"></label><label>${lang(
            "名前",
            "Name"
          )}<input name="label" maxlength="24" value="${escapeAttr(item.name)}"></label></fieldset>`
      )
      .join("")}`,
    lang("保存", "Save"),
    (fields) => {
      const labels = fields.getAll("label");
      const events7 = fields
        .getAll("date")
        .map((dt, i) => ({ dt, name: labels[i].trim() }))
        .filter((r) => r.name);
      if (!optionSave({ events7 })) return t("status.storageError");
    }
  );
}
function bindFinishing() {
  const bind = (action, handler) => {
    const button = app.querySelector(`[data-do="${action}"]`);
    if (button) button.onclick = handler;
  };
  const heat = app.querySelector("#heat7");
  if (heat)
    heat.onchange = () => {
      if (!heat.value || !heat.validity.valid) return;
      const [year, month] = heat.value.split("-").map(Number);
      heatDate = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
      if (heatDate > todayLocal()) heatDate = todayLocal();
      render();
      app.querySelector("#heat7")?.focus();
    };
  bind("todayHeat", () => {
    heatDate = "";
    render();
  });
  bind("week7view", () => {
    weekFocus = weekFocus ? "" : todayLocal();
    render();
  });
  bind("weekBack", () => {
    weekFocus = shift(weekFocus, -7);
    render();
  });
  bind("weekNext", () => {
    const next = shift(weekFocus, 7);
    if (next <= todayLocal()) {
      weekFocus = next;
      render();
    }
  });
  const decimal = app.querySelector("#decimalSpeech");
  if (decimal)
    decimal.onchange = () => {
      stopVoice();
      voiceTranscript = "";
      voiceChoices = [];
      optionSave({ decimalSpeech: decimal.checked });
    };
  app.querySelectorAll("[data-dow7],[data-fluctuation]").forEach((el) => {
    el.onkeydown = (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        el.click();
      }
    };
    el.onclick = () => {
      if (el.dataset.dow7 != null) {
        extraFilters = { weekday: el.dataset.dow7, sources: [] };
        recordDateFrom = recordDateTo = recordSearchQuery = "";
        activeTab = "records";
        pageIndex = 0;
        render();
        window.scrollTo(0, 0);
        return;
      }
      const i = state.records.findIndex((r) => r.dt === el.dataset.fluctuation);
      if (i < 1) return;
      const a = state.records[i - 1],
        b = state.records[i];
      openSheet(
        t("dfl.title"),
        `<p>${a.dt} · ${a.wt} kg → ${b.dt} · ${b.wt} kg</p><p>${daysBetween(a.dt, b.dt)}${t(
          "sht.days"
        )} · ${signedWeight(b.wt - a.wt)}</p>`,
        t("tab.records"),
        () => {
          showHistoryDay(b.dt);
        }
      );
    };
  });
  bind("rest7", () => {
    const { restFrom, restTo } = state.settings;
    openSheet(
      lang("休みの予定", "Planned rest"),
      `<p>${lang(
        "今日が未入力なら昨日まで。両方の欄を空にすると解除します。",
        "Through yesterday if today is blank. Clear both dates to reset."
      )}</p>
      <fieldset id="restDates"><label>${t("records.from")}<input type="date" name="from" value="${escapeAttr(
        restFrom
      )}"></label>
      <label>${t("records.to")}<input type="date" name="to" value="${escapeAttr(
        restTo
      )}"></label></fieldset><output id="restOutput"></output>`,
      t("entry.save"),
      (fields) => {
        const restFrom = fields.get("from"),
          restTo = fields.get("to");
        if (!!restFrom !== !!restTo || restFrom > restTo) return t("entry.invalidDate");
        if (!optionSave({ restFrom, restTo })) return t("status.storageError");
      }
    );
    const box = document.querySelector("#restDates");
    box.onchange = () => {
      const [from, to] = box.querySelectorAll("input");
      const counts = restAdjusted(state.records, from.value, to.value, todayLocal());
      document.querySelector("#restOutput").textContent =
        lang("実際の連続日数", "Actual streak") +
        " " +
        counts.actual +
        " · " +
        lang("休みを除く記録日数", "Recorded days across rest") +
        " " +
        counts.adjusted +
        " · " +
        lang("休み", "Skipped") +
        " " +
        counts.skipped;
    };
    box.onchange();
  });
  bind("height7", () => {
    const history = state.settings.heights || [];
    openSheet(
      lang("日付別の身長", "Height by date"),
      `<p>${lang(
        "開始日より前はプロフィールの身長を使用。空欄で削除。",
        "Dates before the first change use profile height. Clear to delete."
      )}</p>
      ${[...history, { dt: todayLocal(), cm: "" }]
        .map(
          (item) =>
            `<label>${t(
              "entry.date"
            )}<input type="date" required max="${todayLocal()}" name="date" value="${escapeAttr(
              item.dt
            )}"></label><label>cm<input type="number" step="0.1" name="cm" value="${escapeAttr(item.cm)}"></label>`
        )
        .join("")}
      <label class="toggle7"><input type="checkbox" name="recalc">${lang(
        "日付に合わせてBMIを再計算",
        "Recalculate BMI by date"
      )} · ${recordCount(state.records.length)}</label>`,
      lang("保存", "Save"),
      (fields) => {
        const values = fields.getAll("cm");
        const heights = fields
          .getAll("date")
          .map((dt, i) => ({ dt, cm: values[i] }))
          .filter((r) => r.cm)
          .sort((a, b) => a.dt.localeCompare(b.dt));
        if (
          heights.some((r) => !validateProfile({ ...state.profile, heightCm: r.cm }).valid) ||
          new Set(heights.map((r) => r.dt)).size !== heights.length
        )
          return lang("入力値と日付の重複を確認してください。", "Check heights and duplicate dates.");
        const rows = fields.has("recalc")
          ? state.records.map((r) => {
              const cm = heightFor(r.dt, heights);
              return cm
                ? {
                    ...r,
                    bmi: calculateBMI(r.wt, cm),
                    ...(r.alternate
                      ? { alternate: { ...r.alternate, bmi: calculateBMI(r.alternate.wt, cm) } }
                      : {}),
                  }
                : r;
            })
          : state.records;
        if (!commitRecords(rows, null, { ...state.settings, heights })) return t("status.storageError");
        showUndoSnackbar(t("profile.saved"));
      }
    );
  });
  bind("steps7", () => {
    const s = state.settings,
      rows = goalRows(),
      start = rows[0]?.wt,
      target = s.goalWeight;
    if (!start || start === target)
      return setStatus(
        lang("開始と目標に異なる値が必要です。", "Choose different starting and goal values."),
        "error"
      );
    const steps = (s.goalSteps || []).filter(
      (r) => r.start === start && r.target === target && r.date === (s.goalStart || "")
    );
    openSheet(
      lang("中間目標", "Milestones"),
      `<p>${start} → ${target} kg</p>
      ${steps
        .map((item) => {
          const reached = rows.find((r) => (target > start ? r.wt >= item.wt : r.wt <= item.wt));
          return `<p>${escapeAttr(item.name)} · ${Number(item.wt)} kg · ${reached?.dt ?? "—"}</p>`;
        })
        .join("")}
      <label>${lang("名前", "Name")}<input required name="title" maxlength="24"></label>
      <label>kg<input required name="value" type="number" step=".01"></label>`,
      lang("追加", "Add"),
      (fields) => {
        const wt = +fields.get("value"),
          name = fields.get("title").trim();
        if (!name || !(wt > Math.min(start, target) && wt < Math.max(start, target)))
          return lang("開始と目標の間で指定してください。", "Use a value between start and target.");
        if (!optionSave({ goalSteps: [...steps, { name, wt, start, target, date: s.goalStart || "" }] }))
          return t("status.storageError");
      }
    );
  });
}
function needed(i) {
  const minimum = [
    7, 1, 3, 3, 2, 1, 1, 3, 3, 2, 2, 2, 7, 2, 3, 1, 2, 7, 3, 1, 1, 5, 2, 3, 30, 3, 5, 7, 1, 5, 14, 2, 30, 5, 7, 3,
    5, 3, 7,
  ][i];
  const n =
    minimum -
    (i === 4
      ? state.records.filter((r) => r.bf != null).length
      : [19, 37].includes(i)
      ? state.records.filter((r) => r.bmi != null).length
      : state.records.length);
  return n > 0
    ? " · " + lang("最低あと", "At least ") + n + ([19, 37].includes(i) ? " BMI" : i === 4 ? " %" : "")
    : "";
}
function cardGuide(i) {
  const periods = [
    "7 / 5",
    "∞",
    "7D / 30D",
    "7D / 30D",
    "∞",
    "∞",
    "6M",
    "14",
    "∞",
    "7D + 7D",
    "7D",
    "∞",
    "30",
    "3M",
    "10",
    "30D",
    "∞",
    "∞",
    "7D",
    "∞",
    "∞",
    "∞",
    "∞",
    "∞",
    "7 / 30",
    "∞",
    "∞",
    "∞",
    "8W",
    "14",
    "14",
    "∞",
    "∞",
    "∞",
    "∞",
    "∞",
    "∞",
    "∞",
    "12W",
  ];
  const methods = [
    ["変化・頻度・ばらつき・目標との差の加点", "Trend, frequency, spread and goal points"],
    ["記録日の連続数", "Consecutive recorded dates"],
    ["初回と最終の差 ÷ 経過日数", "First to last change divided by elapsed days"],
    ["期間の差から求めた推定値", "Estimate from change over the interval"],
    ["体脂肪率を入力した日のみ", "Only days with body fat"],
    ["最新値、初回との差、連続記録", "Latest, change since first entry and streak"],
    ["暦月別の記録件数", "Entries by calendar month"],
    ["連続日の差の絶対値。棒は最新14組", "Absolute changes on consecutive days, latest 14 pairs shown"],
    ["目標開始日からの変化と残りの差", "Change since goal start and remaining gap"],
    ["前後の週の平均の差", "Difference between weekly means"],
    ["最終日を含む7日間の初回と最終の差", "First to last change over seven days ending at last entry"],
    ["最初の測定日からの経過期間", "Elapsed time since first entry"],
    ["直近の記録から求めた推定幅", "Interval estimated from recent readings"],
    ["月ごとの記録を比較", "Compare entries by month"],
    ["直近10件の推移", "Last ten measurements"],
    ["30日中の記録状況", "Coverage across 30 days"],
    ["過去の最小値・最大値と比較", "Compare with historical extremes"],
    ["同じ曜日の合計 ÷ その曜日の件数", "Sum per weekday divided by its count"],
    ["直近の測定値のばらつき", "Variation in recent readings"],
    ["保存されたBMIを区分別に集計", "Count saved BMI by category"],
    ["次の節目までの差", "Gap to the next milestone"],
    ["平日と土日の平均値", "Weekday and weekend means"],
    ["連続した記録日の集計", "Runs of recorded days"],
    ["全測定値の中の相対位置", "Relative position among all readings"],
    ["直近7件と30件の算術平均", "Mean of the latest 7 and 30 entries"],
    ["最大値と最小値の差", "Maximum minus minimum"],
    ["タグごとの記録の比較", "Compare entries by tag"],
    ["過去の各期間の変化を比較", "Compare changes across past intervals"],
    ["週ごとの記録件数", "Counts by week"],
    ["平均からのばらつき", "Dispersion about the mean"],
    ["直近の体重の変動幅", "Variation among recent weights"],
    ["隣接する日付の間の空白日数", "Missing dates between entries"],
    ["季節ごとの平均", "Means by season"],
    ["一定幅に区切った体重の度数", "Counts in weight bins"],
    ["連続日との差を曜日別に平均", "Average consecutive changes by weekday"],
    ["記録中の極値と日付", "Extremes and dates"],
    ["測定日と体重の直線近似", "Linear regression on date and weight"],
    ["BMIがある日の推移", "Days with recorded BMI"],
    ["当日と前日の差", "Difference from the previous day"],
  ];
  return `<details class="helper"><summary>${lang("集計の見方", "Calculation notes")}</summary>
  <p>${lang(...methods[i])} · ${lang("対象", "Window")} · ${periods[i]} · ${lang(
    "∞ は全履歴、数字は直近の件数、D は日、W は週、M は月。体重の欠測は0として補いません。表示は各欄の桁数に丸めます。元の測定値は変更しません。",
    "∞ means full history, numbers count latest entries, D days, W weeks, M months. Missing weights are never filled with zero. Display rounding leaves measurements unchanged."
  )}</p></details>`;
}
