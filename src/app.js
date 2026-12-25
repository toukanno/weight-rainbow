import { configureReminder, verifyReminders } from "./reminder.js";
import { LocalNotifications } from "@capacitor/local-notifications";
import { inspectBackup, backupPayload, indexHistory, historyPage, selectHistory, inspectHistory, chartWindow, planImport, storeChanges } from "./history.js";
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
  calcAchievements,
  createDefaultProfile,
  createDefaultSettings,
  extractWeightCandidates,
  getBMIStatus,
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
  calcInsight,
  NOTE_TAGS,
  toggleNoteTag,
  filterRecordsByDateRange,
  calcSourceBreakdown,
  calcDayOfWeekAvg,
  calcWeightStability,
  detectMilestone,
  exportRecordsToCSV,
  csvEscape,
  parseCSVImport,
  calcBodyFatStats,
  calcDaysSinceLastRecord,
  calcLongestStreak,
  calcTrendForecast,
  calcSmoothedWeight,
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
  calcCalorieEstimate,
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
} from "./logic.js";
import { createTranslator } from "./i18n.js";
import { NativeSpeechRecognition } from "./native-speech.js";


const app = document.getElementById("app");
const APP_VERSION = "1.1.0";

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
const supportsTextDetection = "TextDetector" in window;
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
let voiceTranscript = "";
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


// Initialize quick weight from last record
{
  const lastRecord = state.records[state.records.length - 1];
  if (lastRecord) {
    quickWeight = lastRecord.wt;
    const tenths = Math.round(lastRecord.wt * 10);
    state.form.pickerInt = Math.floor(tenths / 10);
    state.form.pickerDec = tenths % 10;
    state.form.weight = (tenths / 10).toFixed(1);
  }
}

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

// Initialize reminder system
initReminder();
checkReminderPermission();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopVoice();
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
  return {
    records: history.records,
    profile: { ...createDefaultProfile(), ...profile },
    settings: { ...createDefaultSettings(), ...safeParse(STORAGE_KEYS.settings, {}) },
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
  if (conflict || snapshot.size !== 3) return;
  const repairs = {};
  const choices = [];
  for (const key of ["profile", "settings", "records"]) {
    const raw = snapshot.get(STORAGE_KEYS[key]);
    if (raw === null) continue;
    let value;
    try { value = JSON.parse(raw); } catch { value = null; }
    if (!value || typeof value !== "object" || Array.isArray(value) !== (key === "records")) {
      repairs[key] = key === "records" ? [] : key === "profile" ? createDefaultProfile() : createDefaultSettings();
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

function commitRecords(records, profile, settings) {
  const keys = ["records"];
  if (profile) keys.push("profile");
  if (settings) keys.push("settings");
  if (!persist({ records, profile, settings }, keys)) {
    setStatus(t("status.storageError"), "error");
    return false;
  }
  lastUndoState = { records: state.records, quickWeight, settings: settings ? state.settings : null, profile: profile ? state.profile : null };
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
        <div class="lang-modal-buttons">
          <button type="button" data-lang="ja">🇯🇵 日本語</button>
          <button type="button" data-lang="en">🇬🇧 English</button>
        </div>
      </div>
    </div>
  `;
  app.querySelector("[data-lang]")?.focus();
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
      render();
    });
  });
}

let statusClearTimer = null;
function setStatus(message, kind = "ok") {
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
  return `${Number(weight).toFixed(1)}kg`;
}

function formatBMI(bmi) {
  return bmi ? bmi.toFixed(1) : t("chart.none");
}

function formatNote(note) {
  return escapeAttr(note).replace(/#([\w\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF66-\uFF9F]+)/g, '<span class="note-hashtag">#$1</span>');
}

function getMotivationalMessage(streak, trend, records, goalProgress) {
  if (records.length === 1) return t("motivation.firstRecord");
  if (goalProgress && goalProgress.remaining > 0 && goalProgress.remaining <= 2) return t("motivation.goalClose");
  const lossGoal = state.settings.goalWeight != null && state.settings.goalWeight < records[0]?.wt;
  if (lossGoal && records.length >= 2) {
    const weights = records.map((r) => r.wt);
    const latest = weights[weights.length - 1];
    const allTimeMin = Math.min(...weights.slice(0, -1));
    if (latest < allTimeMin) return t("motivation.newRecord");
  }
  if (streak >= 30) return t("motivation.streak30");
  if (streak >= 14) return t("motivation.streak14");
  if (streak >= 7) return t("motivation.streak7");
  if (streak >= 3) return t("motivation.streak3");
  if (lossGoal && trend === "down") return t("motivation.trendDown");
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
            <button type="button" class="summary-tab ${chartPeriod === "7" ? "active" : ""}" data-chart-period="7" role="tab" aria-selected="${chartPeriod === "7"}">${t("chart.period.7")}</button>
            <button type="button" class="summary-tab ${chartPeriod === "30" ? "active" : ""}" data-chart-period="30" role="tab" aria-selected="${chartPeriod === "30"}">${t("chart.period.30")}</button>
            <button type="button" class="summary-tab ${chartPeriod === "90" ? "active" : ""}" data-chart-period="90" role="tab" aria-selected="${chartPeriod === "90"}">${t("chart.period.90")}</button>
            <button type="button" class="summary-tab ${chartPeriod === "all" ? "active" : ""}" data-chart-period="all" role="tab" aria-selected="${chartPeriod === "all"}">${t("chart.period.all")}</button>
          </div>
          <canvas id="chart" tabindex="0" aria-describedby="chartHelp chartTooltip" width="960" height="${state.settings.chartStyle === "compact" ? 220 : 320}" role="img" aria-label="${t("section.chart")} · ${t("chart.period." + chartPeriod)}${chartStats ? ` — ${chartStats.latestWeight.toFixed(1)}kg, ${t("chart.change")}: ${chartStats.change > 0 ? "+" : ""}${chartStats.change.toFixed(1)}kg, ${recordCount(plotted.length)}` : ""}"></canvas>
          <p id="chartHelp" class="helper">${lang("点から30px以内をタップ、または左右キーで記録を確認できます。","Tap within 30 px of a point or use the arrow keys to inspect records.")}</p>
          <div id="chartTooltip" class="chart-tooltip" role="tooltip" aria-live="polite" style="display:none;"></div>
          ${plotted.length ? `<div class="chart-legend">
            <span class="chart-legend-item"><span class="chart-legend-line gradient"></span>${t("chart.legend.weight")}</span>
            <span data-line="average" class="chart-legend-item"><span class="chart-legend-line dashed accent3"></span>${t("chart.legend.movingAvg")}</span>
            ${Number.isFinite(goalWeight) ? `<span data-line="goal" class="chart-legend-item"><span class="chart-legend-line dashed ok"></span>${t("chart.legend.goal")}</span>` : ""}
            <span data-line="forecast" class="chart-legend-item"><span class="chart-legend-line dashed accent2"></span>${t("chart.legend.forecast")}</span>
          </div>` : ""}
          <div class="stat-grid">
            ${renderStat(t("chart.latest"), chartStats ? formatWeight(chartStats.latestWeight) : "--")}
            ${renderStat(t("chart.min"), chartStats ? formatWeight(chartStats.minWeight) : "--")}
            ${renderStat(t("chart.max"), chartStats ? formatWeight(chartStats.maxWeight) : "--")}
            ${renderStat(t("chart.avg"), chartStats ? formatWeight(chartStats.avgWeight) : "--")}
          </div>
        </section>`;
}

function bindChart() {
  const panel = app.querySelector("#historyChart");
  if (!panel) return;
  panel.querySelector('[data-action="share-chart"]')?.addEventListener("click", shareChart);
  panel.querySelectorAll("[data-chart-period]").forEach(button => {
    button.onclick = () => {
      chartPeriod = button.dataset.chartPeriod;
      const plotted = chartWindow(state.records, chartPeriod, todayLocal());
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
  document.title = t("app.title");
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

  const plotted = activeTab === "graph" ? chartWindow(state.records, chartPeriod, todayLocal()) : [];
  const stats = activeTab === "input" ? calcStats(state.records, state.profile) : null;
  const dailyDiff = calcDailyDiff(state.records);
  const goalWeight = validateWeight(state.settings.goalWeight).weight;
  const goalProgress = calcGoalProgress(state.records, goalWeight);
  const goalPrediction = calcGoalPrediction(state.records, goalWeight);
  const goalMilestones = calcGoalMilestones(state.records, goalWeight);
  const periodDays = summaryPeriod === "week" ? 7 : 30;
  const periodSummary = calcPeriodSummary(state.records, periodDays);
  const streak = calcStreak(state.records);
  const trend = calcWeightTrend(state.records);
  const weeklyRate = calcWeeklyRate(state.records);
  const motivation = getMotivationalMessage(streak, trend, state.records, goalProgress);
  const daysSinceLast = calcDaysSinceLastRecord(state.records);
  // Duplicate date warning
  const selectedDate = state.form.date || todayLocal();
  const existingRecord = state.records.find((r) => r.dt === selectedDate);

  app.innerHTML = `
    <main class="app-shell tab-layout">
      ${activeTab === "input" ? "" : `<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">${t("tab." + activeTab)}</h1>`}
      <!-- Tab Content -->
      ${activeTab === "input" ? `
      <div class="tab-page tab-input">
        <!-- Mini status header -->
        <div class="input-header">
          <h1 class="input-title">${t("app.title")}</h1>
          ${stats ? `<div class="input-current-weight">${formatWeight(stats.latestWeight)}</div>` : ""}
          ${dailyDiff ? `<div class="input-diff ${dailyDiff.diff > 0 ? "positive" : dailyDiff.diff < 0 ? "negative" : "zero"}">${dailyDiff.diff > 0 ? "+" : ""}${dailyDiff.diff.toFixed(1)} kg</div>` : ""}
          <div class="input-meta-row">
            ${streak > 0 ? `<span class="streak-badge-sm${streak >= 7 ? " rainbow" : ""}">${streak >= 7 ? "🌈" : "🔥"} ${streak}${t("streak.days")}</span>` : ""}
            ${trend ? `<span class="trend-sm ${trend}">${trend === "down" ? "📉" : trend === "up" ? "📈" : "➡️"}</span>` : ""}
            ${daysSinceLast !== null && daysSinceLast >= 1 ? `<span class="freshness-sm">${daysSinceLast === 1 ? t("freshness.yesterday") : t("freshness.days").replace("{days}", daysSinceLast)}</span>` : ""}
          </div>
          ${motivation ? `<p class="motivation-sm">${motivation}</p>` : ""}
        </div>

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
              <div class="field">
                <label for="bodyFat">${t("bodyFat.label")}</label>
                <input id="bodyFat" name="bodyFat" inputmode="decimal" autocomplete="off" placeholder="${escapeAttr(t("bodyFat.hint"))}" value="${escapeAttr(state.form.bodyFat)}" />
              </div>
            </div>
            <div class="field">
              <label for="entryNote">${t("entry.note")} <small id="noteLeft">${100-state.form.note.length}/100</small></label>
              <input id="entryNote" name="note" type="text" maxlength="100" placeholder="${escapeAttr(t("entry.noteHint"))}" value="${escapeAttr(state.form.note)}" />
              <div class="note-tags-row" role="group" aria-label="${t("note.tags")}">
                ${NOTE_TAGS.map((tag) => {
                  const active = (state.form.note || "").split(/\s+/).includes(`#${tag}`);
                  return `<button type="button" class="note-tag${active ? " active" : ""}" data-note-tag="${tag}" aria-pressed="${active}">${t("note.tag." + tag)}</button>`;
                }).join("")}
              </div>
            </div>

            <div class="voice-box ${activeEntryMode === "voice" ? "" : "hidden"}">
              <h2>${t("entry.voice")}</h2>
              <p>${supportsSpeech ? isNativePlatform ? t("entry.voiceHint") : lang("音声の処理先はブラウザによって異なり、外部サービスに送信されることがあります。","Your browser may send audio to an external speech service.") : t("entry.voiceUnsupported")}</p>
              <div class="row" style="margin-top: 12px;">
                <button type="button" class="btn secondary" data-action="toggle-voice" ${supportsSpeech ? "" : "disabled"}>
                  ${voiceActive ? t("entry.voiceStop") : t("entry.voiceStart")}
                </button>
                ${voiceActive ? `<span class="voice-active-indicator">${t("status.listening")}</span>` : ""}
              </div>
              <div class="voice-transcript">${escapeAttr(voiceTranscript || t("entry.lastVoice"))}</div>
            </div>

            <div class="photo-box ${activeEntryMode === "photo" ? "" : "hidden"}">
              <h2>${t("entry.photo")}</h2>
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
                <img class="photo-preview" src="${imagePreviewUrl}" alt="${t("entry.photoPreview")}" data-action="zoom-photo" />
                <p class="helper hint-small" style="margin-top: 4px; text-align: center;">${t("photo.zoomHint")}</p>
                ${!supportsTextDetection && !detectedWeights.length ? `<p class="helper" style="margin-top: 8px; text-align: center;">${t("photo.manualHint")}</p>` : ""}
              ` : ""}
              ${detectedWeights.length ? `<div style="margin-top: 12px;"><div class="helper">${t("entry.photoDetected")}</div><div class="chip-row" style="margin-top: 8px;">${detectedWeights.map((weight) => `<button type="button" class="chip" data-pick-weight="${weight}">${formatWeight(weight)}</button>`).join("")}</div></div>` : ""}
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

            <div class="chart-tools">
              ${state.records.length ? `<button type="button" class="chip" data-action="copy-last">${lang("前回からコピー","Copy last entry")}</button>` : ""}
              <button type="button" class="chip" data-action="clear-entry">${lang("入力をクリア","Clear form")}</button>
            </div>
            <!-- Quick Record Section -->
            <div class="quick-section">
              <h2>${t("quick.title")}</h2>
              <p class="helper">${t("quick.hint")}</p>
              <div class="quick-display" id="quickDisplay">${quickWeight.toFixed(1)} kg</div>
              <div class="quick-buttons" role="group" aria-label="${t("quick.title")}">
                <button type="button" data-quick-adj="-1.0" aria-label="-1.0 kg">-1.0</button>
                <button type="button" data-quick-adj="-0.5" aria-label="-0.5 kg">-0.5</button>
                <button type="button" data-quick-adj="-0.1" aria-label="-0.1 kg">-0.1</button>
                <button type="button" data-quick-adj="+0.1" aria-label="+0.1 kg">+0.1</button>
                <button type="button" data-quick-adj="+0.5" aria-label="+0.5 kg">+0.5</button>
                <button type="button" data-quick-adj="+1.0" aria-label="+1.0 kg">+1.0</button>
              </div>
              <div class="quick-buttons" style="margin-top:10px;">
                <button type="button" class="quick-save" data-action="quick-save">${t("quick.save")} · ${quickWeight.toFixed(1)}kg</button>
              </div>
            </div>
          </div>

        </section>

        <!-- Goal progress on input tab -->
        ${goalProgress ? `
        <div class="goal-mini">
          <div class="goal-mini-label">${t("goal.title")}: ${Number.isFinite(goalWeight) ? formatWeight(goalWeight) : ""}</div>
          <div class="progress-bar-track" role="progressbar" aria-label="${t("goal.title")}" aria-valuenow="${goalProgress.percent}" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-bar-fill" style="width: ${goalProgress.percent}%"></div>
          </div>
          <div class="goal-mini-text">${goalProgress.delta ? lang("目標との差 ", "Difference ") + (goalProgress.delta > 0 ? "+" : "") + goalProgress.delta + "kg" : goalProgress.remaining <= 0 ? t("goal.achieved") : `${t("goal.remaining")}: ${goalProgress.remaining.toFixed(1)}kg (${goalProgress.percent}%)`}</div>
        </div>
        ` : ""}
      </div>
      ` : ""}

      ${activeTab === "graph" ? `
      <div class="tab-page tab-graph">
        ${chartPanel(plotted)}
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
          <div class="rate-box">
            <div class="label">${t("rate.title")}</div>
            ${weeklyRate
              ? `<div class="rate-value ${weeklyRate.weeklyRate < 0 ? "loss" : weeklyRate.weeklyRate > 0 ? "gain" : "neutral"}">${weeklyRate.weeklyRate > 0 ? "+" : ""}${t("rate.value").replace("{rate}", weeklyRate.weeklyRate.toFixed(2))}</div>
                <div class="helper">${t("rate.period").replace("{days}", weeklyRate.totalDays).replace("{change}", (weeklyRate.totalChange > 0 ? "+" : "") + weeklyRate.totalChange.toFixed(1))}</div>`
              : `<div class="helper">${t("rate.insufficient")}</div>`}
          </div>
          ${renderMomentumScore()}
          ${renderStreakRewards()}
          ${renderWeightVelocity()}
          ${renderCalorieEstimate()}
          ${renderBodyFatStats()}
          ${renderShareProgress()}
          ${renderEntryCountByMonth()}
          ${renderDailyFluctuation()}
          ${renderGoalCountdown()}
          ${renderWeekOverWeek()}
          ${renderTrendSummary()}
          ${renderTrackingAnniversary()}
          ${renderWeightConfidence()}
          ${renderMonthlyChange()}
          ${renderWeightSparkline()}
          ${renderDataCompleteness()}
          ${renderPersonalBest()}
          ${state.records.length >= 3 ? `
          <div class="analytics-toggle-section">
            <button type="button" class="btn ghost full-width-btn" data-action="toggle-analytics" aria-expanded="${showAdvancedAnalytics}">
              ${showAdvancedAnalytics ? t("analytics.showLess") : t("analytics.showMore")}
            </button>
            ${showAdvancedAnalytics ? `
            <div class="advanced-analytics">
              ${renderDayOfWeekAvg()}
              ${renderStability()}
              ${renderBMIDistribution()}
              ${renderNextMilestones()}
              ${renderWeekdayWeekend()}
              ${renderConsistencyStreak()}
              ${renderWeightPercentile()}
              ${renderMovingAverages()}
              ${renderWeightRange()}
              ${renderTagImpact()}
              ${renderBestPeriod()}
              ${renderWeeklyFrequency()}
              ${renderWeightVariance()}
              ${renderWeightPlateau()}
              ${renderRecordGaps()}
              ${renderSeasonality()}
              ${renderWeightDistribution()}
              ${renderDayOfWeekChange()}
              ${renderPersonalRecords()}
              ${renderWeightRegression()}
              ${renderBMIHistory()}
              ${renderWeightHeatmap()}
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
          ${renderCalendar()}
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
        <section class="panel">
          <div class="section-header">
            <div><h2>${t("goal.title")}</h2></div>
            <button type="button" class="btn secondary" data-action="save-goal">${t("goal.save")}</button>
          </div>
          <div class="field">
            <label for="goalWeight">${t("goal.set")}</label>
            <input id="goalWeight" name="goalWeight" inputmode="decimal" autocomplete="off" value="${escapeAttr(goalDraft)}" />
          </div>
          ${goalProgress ? `
          <div class="goal-detail" style="margin-top:12px;">
            <div class="progress-bar-track" role="progressbar" aria-label="${t("goal.title")}" aria-valuenow="${goalProgress.percent}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar-fill" style="width: ${goalProgress.percent}%"></div>
              ${goalMilestones ? goalMilestones.filter((m) => m.pct < 100).map((m) => `<div class="goal-milestone-marker${m.reached ? " reached" : ""}" style="left:${m.pct}%" title="${t("goal.milestone").replace("{pct}", m.pct)}"></div>`).join("") : ""}
            </div>
            <div class="progress-text">
              <span>${t("goal.progress")}</span>
              <span>${goalProgress.delta ? lang("目標との差 ", "Difference ") + (goalProgress.delta > 0 ? "+" : "") + goalProgress.delta + "kg" : goalProgress.remaining <= 0 ? t("goal.achieved") : `${t("goal.remaining")}: ${goalProgress.remaining.toFixed(1)}kg`}</span>
            </div>
            ${goalPrediction ? `<div class="prediction-text">${t("goal.prediction")}: ${
              goalPrediction.achieved ? t("goal.predictionAchieved")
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

        <!-- Data management -->
        <section class="panel">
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
              <p id="recordSummary" role="status"></p>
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
              <button class="chip" type="button" data-days="7">${t("velocity.week")}</button>
              <button class="chip" type="button" data-days="30">${t("velocity.month")}</button>
              <button class="chip" type="button" data-action="reset-filters">${t("records.clearRange")}</button>
            </div>
          </div>` : ""}
          <div class="record-list"></div>
          ${renderSourceBreakdown()}
          <p class="helper" id="exportCount"></p>
          <div class="export-grid">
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
  drawChart(plotted);

  if (rainbowVisible) {
    spawnConfetti();
    // Vibrate on supported devices for haptic feedback
    if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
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

function renderMetric(label, value) {
  return `<div class="metric"><div class="label">${label}</div><div class="value">${value}</div></div>`;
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
    <button type="button" data-action="cal-next" aria-label="${lang("次の月","Next month")}">${t("calendar.next")}</button>
    ${!isCurrentMonthView ? `<button type="button" class="btn ghost" data-action="cal-today" style="margin-left:4px;font-size:0.72rem;">${t("diff.today")}</button>` : ""}
  </div>`;
  const ym = data.label;
  const missing = data.days.filter(d=>d.wt === null && d.dt <= todayLocal() && d.dt >= state.records[0]?.dt);
  html += `<div class="chart-tools">
    <input id="jumpMonth" type="month" value="${ym}" aria-label="${lang("年月を指定","Jump to month")}">
    ${state.records.length ? `<button type="button" class="chip" data-action="oldest">${lang("最初の月","First month")}</button>` : ""}
    <button type="button" class="chip" data-action="month-records">${lang("月の履歴","Month history")}</button>
  </div>
  ${missing.length ? `<details><summary>${lang("未記録日","Missing days")} · ${missing.length}</summary>
    <div class="chart-tools">${missing.map(d=>`<button class="chip" data-missing="${d.dt}">${d.dt}</button>`).join("")}</div></details>` : ""}`;
  html += `<div class="calendar-grid">`;
  for (const key of dayNames) {
    html += `<div class="calendar-header">${t(key)}</div>`;
  }
  for (let i = 0; i < data.startDow; i++) {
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
        const alpha = Math.min(50, Math.round(Math.abs(change) * 30 + 15));
        bg = `background: color-mix(in srgb, var(--ok, #10b981) ${alpha}%, transparent)`;
      } else if (change > 0) {
        const alpha = Math.min(50, Math.round(change * 30 + 15));
        bg = `background: color-mix(in srgb, var(--warn, #f59e0b) ${alpha}%, transparent)`;
      } else {
        bg = `background: color-mix(in srgb, var(--accent) 20%, transparent)`;
      }
      changeLabel = ` (${change > 0 ? "+" : ""}${change.toFixed(1)})`;
    } else if (hasRecord) {
      const intensity = d.intensity !== null ? d.intensity : 0;
      bg = `background: color-mix(in srgb, var(--accent) ${Math.round(20 + intensity * 60)}%, transparent)`;
    }
    html += `<button type="button" data-day="${d.dt}" ${isToday ? 'aria-current="date"' : ""} ${d.dt > todayLocal() ? "disabled" : ""} class="calendar-cell${hasRecord ? " has-record" : ""}${isToday ? " today" : ""}" style="${bg}" title="${hasRecord ? `${d.wt}kg${changeLabel}` : ""}"${hasRecord ? ` aria-label="${d.day} ${d.wt}kg${changeLabel}"` : ` aria-label="${d.day} · ${d.dt} ${d.dt > todayLocal() ? "" : lang("記録を追加","Add record")}"`}>
      <span class="calendar-day">${d.day}${change > 0 ? "↑" : change < 0 ? "↓" : ""}</span>
      ${hasRecord ? `<span class="calendar-wt">${d.wt}</span>` : ""}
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
  const bmiText = record.bmi ? `${record.bmi.toFixed(1)} / ${t(getBMIStatus(record.bmi))}` : t("chart.none");
  let diffHtml = "";
  if (prevRecord) {
    const diff = Math.round((record.wt - prevRecord.wt) * 10) / 10;
    if (diff !== 0) {
      const cls = diff < 0 ? "negative" : "positive";
      diffHtml = `<span class="record-diff ${cls}">${diff > 0 ? "+" : ""}${diff.toFixed(1)}</span>`;
    }
  }
  const badgeHtml = badge ? ` <span class="record-badge record-badge-${badge.type}" title="${badge.label}">${badge.icon}</span>` : "";
  return `
    <div class="record-item${badge ? ` record-${badge.type}` : ""}">
      <div class="record-row">
        <div class="tag tag-${escapeAttr(record.source || "manual")}">${escapeAttr(t(`entry.source.${record.source || "manual"}`))}${badgeHtml}</div>
        <div>
          <div class="record-weight">${Number.isInteger(record.wt * 10) ? formatWeight(record.wt) : record.wt + "kg"} ${diffHtml}</div>
          ${prevRecord && (recordSearchQuery || recordDateFrom || recordDateTo) ? `<div class="helper">${lang("比較元","Compared with")} ${prevRecord.dt} · ${prevRecord.wt}kg</div>` : ""}
          ${typeof record.editedAt === "string" ? `<div class="helper">${lang("編集済み","Edited")} ${escapeAttr(record.editedAt.slice(0,10))}</div>` : ""}
          <div class="helper">${escapeAttr(record.dt)} (${t("day." + new Date(record.dt + "T00:00:00").getDay())})${record.imageName ? ` / ${escapeAttr(record.imageName)}` : ""}</div>
        </div>
        <div class="helper">${t("bmi.title")}: ${bmiText}${record.bf ? ` / ${t("bodyFat.label")}: ${Number(record.bf).toFixed(1)}%` : ""}</div>
        ${record.note ? `<div class="helper record-note">📝 ${formatNote(record.note)}</div>` : ""}
      </div>
      <div class="record-actions">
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

function renderCalorieEstimate() {
  const c = calcCalorieEstimate(state.records);
  if (!c) return "";
  const renderPeriod = (data, labelKey) => {
    if (!data) return "";
    const status = data.dailyKcal > 50 ? "surplus" : data.dailyKcal < -50 ? "deficit" : "balanced";
    const color = status === "deficit" ? "var(--ok, #10b981)" : status === "surplus" ? "var(--warn, #f59e0b)" : "var(--text)";
    return `
      <div class="calorie-card">
        <div class="calorie-label">${t("calorie." + labelKey)} · ${data.days}${lang("日間"," days")}</div>
        <div class="calorie-status" style="color:${color};font-weight:600;">${t("calorie." + status)}</div>
        <div class="calorie-value">${t("calorie.daily").replace("{kcal}", Math.abs(data.dailyKcal))}</div>
        <div class="calorie-total">${t("calorie.total").replace("{kcal}", Math.abs(data.totalKcal))}</div>
      </div>`;
  };
  return `
    <div class="calorie-section">
      <div class="helper">${t("calorie.title")}</div>
      <div class="calorie-cards">
        ${renderPeriod(c.week, "week")}
        ${renderPeriod(c.month, "month")}
      </div>
      <div class="helper hint-small">${t("calorie.hint")}</div>
    </div>
  `;
}

function renderMomentumScore() {
  const m = calcMomentumScore(state.records, state.settings.goalWeight);
  if (!m) return "";
  const color = m.level === "great" ? "var(--ok, #10b981)" : m.level === "good" ? "var(--accent)" : m.level === "fair" ? "var(--warn, #f59e0b)" : "var(--error, #ef4444)";
  const pct = m.score;
  return `
    <div class="momentum-section">
      <div class="helper">${t("momentum.title")}</div>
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
      <div class="helper hint-small">${t("bmiHist.hint")}</div>
    </div>
  `;
}

function renderWeightHeatmap() {
  const hm = calcWeightHeatmap(state.records);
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
    <div class="heatmap-section">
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
          return `<div class="dow-avg-item">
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
  const goal = Number(state.settings.goalWeight);
  const heightCm = state.profile?.heightCm || 0;
  const data = calcShareText(state.records, goal, heightCm);
  if (!data) return [];

  return [
    `${t("sht.current")}: ${data.currentWt}kg`,
    `${t("sht.change")}: ${data.sign}${data.change}kg (${data.days}${t("sht.days")})`,
    data.streak > 1 ? `${state.records.at(-1).dt} ${t("sht.streak")}: ${data.streak}${t("sht.days")}` : "",
    data.bmi ? `BMI: ${data.bmi}` : "",
    data.goalPct != null ? `${t("sht.goal")}: ${data.goalPct}%` : "",
  ].filter(Boolean);
}

function renderShareProgress() {
  const lines = shareLines();
  if (!lines.length) return "";
  return `
    <div class="sht-section">
      <div class="helper">${t("sht.title")}</div>
      <div class="sht-preview">${lines.join(" | ")}</div>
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
    return `<div class="dfl-bar" style="height:${pct}%;background:${color}" title="${f.dt}: ${f.change}kg"></div>`;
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
  if (!goal) return "";
  const data = calcGoalCountdown(state.records, goal);
  if (!data) return "";

  if (data.reached) {
    return `<div class="gcd-section"><div class="helper">${t("gcd.title")}</div><div class="gcd-reached">${t("gcd.reached")}</div></div>`;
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
  const icons = { losing_fast: "📉", losing: "📉", stable: "⚖️", gaining: "📈", gaining_fast: "📈", insufficient: "📊" };
  const icon = icons[data.status] || "";
  const msg = t(`trs.${data.status}`);
  const detail = data.status !== "insufficient" ? `${t("trs.in")}${data.days}${t("trs.days")}: ${data.changeKg > 0 ? "+" : ""}${data.changeKg}kg` : "";
  return `
    <div class="trs-section">
      <div class="helper">${t("trs.title")}</div>
      <div class="trs-card trs-${data.status}">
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
        ${data.isNewLow ? `<div class="pb-new">${t("pb.newlow")}</div>` : ""}
        <div class="pb-row"><span>${t("pb.low")}</span><span class="pb-val">${data.allTimeLow}kg <span class="pb-dt">(${data.lowDt})</span></span></div>
        <div class="pb-row"><span>${t("pb.high")}</span><span class="pb-val">${data.allTimeHigh}kg</span></div>
        ${!data.isNewLow ? `<div class="pb-dist">${t("pb.from")}: +${data.distFromLow}kg</div>` : ""}
      </div>
    </div>
  `;
}

function historyFilters() {
  const f = extraFilters;
  const bounds = (key,label) => `<fieldset><legend>${label}</legend><div class="date-range-fields">
    ${["Min","Max"].map((suffix,i)=>`<label>${i ? lang("上限","Max") : lang("下限","Min")}
    <input type="number" inputmode="decimal" step="any" data-filter="${key+suffix}" value="${escapeAttr(f[key+suffix] || "")}" ${key==="b" && f.emptyFat ? "disabled":""}></label>`).join("")}
    </div></fieldset>`;
  return `<details id="advanced" ${Object.keys(f).length>1 || f.sources.length ? "open":""}>
    <summary>${lang("詳細条件と並べ替え","Filters and sorting")}</summary>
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
  return selectHistory(recordDateFrom || recordDateTo ? filterRecordsByDateRange(matches, recordDateFrom, recordDateTo) : matches, extraFilters);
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
  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">${t(state.records.length ? "records.noMatch" : "records.empty")}</div>`;
    return;
  }
  const size = showAllRecords || hasFilter ? 50 : 5;
  pageIndex = Math.min(pageIndex, Math.floor((filtered.length - 1) / size));
  const displayed = historyPage(filtered, pageIndex, size, extraFilters.sort);
  if (indexed?.rows !== state.records) indexed = indexHistory(state.records);
  const {low, high, positions} = indexed;
  list.innerHTML = displayed.map((record) => {
    const idx = positions.get(record) ?? -1;
    const prevRecord = idx > 0 ? state.records[idx - 1] : null;
    let badge = null;
    if (state.records.length >= 3 && low !== high && record.wt === low) badge = { type: "best", icon: "↓", label: lang("最小値","Minimum") };
    else if (state.records.length >= 3 && low !== high && record.wt === high) badge = { type: "highest", icon: "📍", label: t("records.highest") };
    return renderRecord(record, prevRecord, badge);
  }).join("");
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
    calendarYear = Number(ym.slice(0,4));
    calendarMonth = Number(ym.slice(5))-1;
    render();
  };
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
  app.querySelector(".calendar-grid")?.addEventListener("click", event => {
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
      activeTab = button.dataset.tab;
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

  app.querySelector('[data-action="save-profile"]')?.addEventListener("click", saveProfile);
  app.querySelector('[data-action="save-settings"]')?.addEventListener("click", saveSettings);
  app.querySelector('[data-action="save-record"]')?.addEventListener("click", saveRecordFromPicker);
  app.querySelector('[data-action="export-data"]')?.addEventListener("click", exportData);
  app.querySelector('[data-action="reset-data"]')?.addEventListener("click", resetData);
  app.querySelector('[data-action="pick-native-photo"]')?.addEventListener("click", () => pickNativePhoto(CameraSource.Photos));
  app.querySelector('[data-action="take-photo"]')?.addEventListener("click", () => pickNativePhoto(CameraSource.Camera));
  app.querySelector('[data-action="toggle-voice"]')?.addEventListener("click", toggleVoiceInput);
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
    const txt = shareLines().join("\n");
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
    if (key === "emptyFat") app.querySelectorAll('[data-filter^="b"]').forEach(el=>el.disabled=extraFilters.emptyFat);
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
    button.addEventListener("click", () => {
      const adj = parseFloat(button.dataset.quickAdj);
      quickWeight = Math.round((quickWeight + adj) * 10) / 10;
      quickWeight = Math.max(20, Math.min(300, quickWeight));
      const display = document.getElementById("quickDisplay");
      if (display) display.textContent = `${quickWeight.toFixed(1)} kg`;
      refreshWeight();
    });
  });

  app.querySelectorAll("[data-pick-weight]").forEach((button) => {
    button.addEventListener("click", () => {
      const w = parseFloat(button.dataset.pickWeight);
      weightSource = "photo";
      Object.assign(state.form, pickerValue(w));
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
    if (!commitRecords(state.records.filter(r => r.dt !== button.dataset.deleteDate))) return;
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

  app.querySelectorAll("input, select").forEach((element) => {
    element.addEventListener("input", handleFieldInput);
    element.addEventListener("change", handleFieldInput);
  });

  // Enter key on note or body fat field triggers save
  const noteInput = document.getElementById("entryNote");
  const bfInput = document.getElementById("bodyFat");
  const handleEnterSave = (e) => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); saveRecordFromPicker(); } };
  noteInput?.addEventListener("keydown", handleEnterSave);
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
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const goal = validateWeight(state.settings.goalWeight).weight;
  if (!goal || !previous.length || Math.abs(newWeight - goal) >= Math.abs(previous.at(-1).wt - goal)) return;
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
  app.querySelector('[data-action="quick-save"]').textContent = [t("quick.save"),date,quickWeight.toFixed(1)+"kg"].join(" · ");
  const bmi = calculateBMI(value,state.profile.heightCm);
  app.querySelector(".save-meta .helper").textContent = bmi ? t("entry.bmiReady")+" · "+formatBMI(bmi) : "";
  const diff = value - state.records.at(-1)?.wt;
  app.querySelector("#weightPreview").innerHTML = !Number.isFinite(diff) ? "" : `<div class="entry-preview">
    <span class="entry-preview-diff ${diff>0?"positive":diff<0?"negative":"zero"}">${signedWeight(diff)} ${t("entry.preview.vsLast")}</span>
    ${Math.abs(diff)>=2 ? `<span class="entry-preview-warn">${t("entry.preview.large")}</span>` : ""}</div>`;
}

function saveRecordFromPicker() {
  const result = validateWeight(state.form.weight || `${state.form.pickerInt}.${state.form.pickerDec}`);
  if (!result.valid) return setStatus(t(result.error),"error");
  saveRecordWithWeight(result.weight, weightSource);
}

function quickSaveRecord() {
  saveRecordWithWeight(quickWeight, "quick");
}



function saveRecordWithWeight(weight, source) {
  if (activeEntryMode === "voice" && voiceTranscript && !parseVoiceWeight(voiceTranscript)) {
    setStatus(lang("kg単位で再入力するか、手入力に切り替えてください。","Retry in kilograms or switch to manual entry."), "error");
    return;
  }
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
      .replace("{weight}", existing.wt.toFixed(1)))) return;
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

  const updated = upsertRecord(state.records, record);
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
  if (navigator.vibrate) navigator.vibrate(50);
  showUndoSnackbar(`${t("entry.saved")} · ${record.wt.toFixed(1)}kg`);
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
  if (!lastUndoState) return;
  clearTimeout(undoTimer);
  const {records, profile, settings, quickWeight: oldWeight} = lastUndoState;
  if (!persist({records, profile, settings}, ["records", ...(profile ? ["profile"] : []), ...(settings ? ["settings"] : [])])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  state.records = records;
  applyRestored(profile, settings);
  refreshReminder();
  quickWeight = oldWeight;
  Object.assign(state.form, pickerValue(quickWeight));
  weightSource = "manual";
  lastUndoState = null;
  clearTimeout(undoTimer);
  setStatus(t("undo.done"));
}

function clearPhoto() {
  photoSession++;
  if (imagePreviewUrl.startsWith("blob:")) URL.revokeObjectURL(imagePreviewUrl);
  imagePreviewUrl = "";
  state.form.imageName = "";
  detectedWeights = [];
  if (weightSource === "photo") weightSource = "manual";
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
}

function stopCapture() {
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
    const detector = new window.TextDetector();
    for (const filter of ["none", "grayscale(1) contrast(170%)"]) {
      ctx.filter = filter;
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const blocks = await detector.detect(canvas);
      const candidates = extractWeightCandidates(blocks.map(b => b.rawValue).join(" "));
      if (candidates.length) return candidates;
    }
    return [];
  } finally {
    bitmap.close();
  }
}

async function readPhoto(url, name, blob) {
  clearPhoto();
  const current = photoSession;
  imagePreviewUrl = url;
  state.form.imageName = name;
  render();
  if (!supportsTextDetection) return;
  try {
    const candidates = await detectWeightsFromImage(blob || await (await fetch(url)).blob());
    if (current !== photoSession) return;
    detectedWeights = candidates;
    const picked = pickWeightCandidate(candidates, state.records.at(-1)?.wt);
    if (picked) {
      weightSource = "photo";
      Object.assign(state.form, pickerValue(picked));
    }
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
  recognition.lang = state.settings.language === "ja" ? "ja-JP" : "en-US";
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    voiceActive = true;
    statusMessage = "";
    render();
  };

  recognition.onresult = (event) => {
    voiceTranscript = Array.from(event.results)
      .map((result) => result[0]?.transcript || "")
      .join(" ");

    const weight = parseVoiceWeight(voiceTranscript, state.records.at(-1)?.wt ?? null);
    if (weight) {
      weightSource = "voice";
      Object.assign(state.form, pickerValue(weight));
    }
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
  const language = state.settings.language === "ja" ? "ja-JP" : "en-US";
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
      voiceTranscript = matches?.find(text => parseVoiceWeight(text, state.records.at(-1)?.wt)) || matches?.[0] || "";
      const weight = parseVoiceWeight(voiceTranscript, state.records.at(-1)?.wt);
      if (weight) {
        weightSource = "voice";
        Object.assign(state.form, pickerValue(weight));
      }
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
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const rows = records.map((r) => ({
      [t("export.header.date")]: r.dt,
      [t("export.header.weight")]: r.wt,
      [t("export.header.bmi")]: r.bmi ?? "",
      [t("export.header.bodyFat")]: r.bf ?? "",
      [t("export.header.source")]: r.source ?? "manual",
      [t("export.header.note")]: r.note ?? "",
    }));
    const XLSX = await import("./excel.js");
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, t("chart.records"));
    await downloadFile(XLSX.write(wb, {type: "array", bookType: "xlsx"}),
      `weight-rainbow-${todayLocal()}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    setStatus(t("export.excelDone"));
  } catch (error) {
    if (error.name === "AbortError") return;
    setStatus(t("export.error"), "error");
  }
}



async function exportCSV() {
  const records = matchingRecords();
  if (!records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const headers = [t("export.header.date"), t("export.header.weight"), t("export.header.bmi"), t("export.header.bodyFat"), t("export.header.source"), t("export.header.note")];
    const header = headers.map(csvEscape).join(",");
    const lines = records.map((r) =>
      [r.dt, r.wt, r.bmi ?? "", r.bf ?? "", r.source ?? "manual", r.note ?? ""].map(csvEscape).join(",")
    );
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
      dialog.querySelector(".sheet-error").textContent = error;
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
  openSheet(t("records.edit") + " · " + date, `
    <label>${t("entry.weight")}<input name="wt" inputmode="decimal" required value="${record.wt}"></label>
    <label>${t("bodyFat.label")}<input name="bf" inputmode="decimal" value="${escapeAttr(record.bf ?? "")}"></label>
    <label>${t("entry.note")}<textarea name="note" maxlength="100" rows="3">${escapeAttr(record.note)}</textarea></label>
  `, t("records.update"), fields => {
    const weight = validateWeight(fields.get("wt"));
    const fat = validateBodyFat(fields.get("bf"));
    if (!weight.valid || !fat.valid) return t(weight.error || fat.error);
    const updated = buildRecord({date, profile: state.profile, weight: weight.weight,
      source: record.source || "manual", bodyFat: fat.bodyFat, note: fields.get("note"),
      imageName: record.imageName || ""});
    if (record.wt === updated.wt) updated.bmi = record.bmi;
    else if (record.bmi && !updated.bmi && !window.confirm(lang("身長がないのでBMIを再計算できません。空欄で保存しますか？","Height missing. Save without BMI?"))) return t("profile.height");
    updated.createdAt = record.createdAt;
    updated.editedAt = new Date().toISOString();
    if (!commitRecords(upsertRecord(state.records, updated))) return t("status.storageError");
    const visible = matchingRecords().some(r => r.dt === date);
    showUndoSnackbar(t("records.updated") + (visible ? "" : lang(" · 絞り込み対象外です。条件を解除すると表示されます。"," · Outside current filters. Clear filters to show.")));
  });
}

function previewImport(rows, errors = [], profile, settings) {
  const validated = profile && typeof profile === "object" && !Array.isArray(profile) ? validateProfile(profile) : null;
  const restored = validated?.valid ? {...validated.profile, heightCm: validated.profile.heightCm ?? "", age: validated.profile.age ?? ""} : null;
  const original = state.records;
  const session = importSession;
  const plan = planImport(state.records, rows, todayLocal(), errors.length, restored?.heightCm || state.profile.heightCm);
  const options = {};
  if (settings && typeof settings === "object") {
    if (settings.goalWeight === null || validateWeight(settings.goalWeight).valid) options.goalWeight = validateWeight(settings.goalWeight).weight ?? null;
    if (THEME_LIST.some(item => item.id === settings.theme)) options.theme = settings.theme;
    if (["ja","en"].includes(settings.language)) options.language = settings.language;
    if (["compact","detailed"].includes(settings.chartStyle)) options.chartStyle = settings.chartStyle;
  }
  const labels = {goalWeight:t("goal.title"), theme:t("settings.theme"), language:t("settings.language"), chartStyle:t("settings.chartStyle")};
  const choice = (key, label) => `<label class="replace-option"><input type="checkbox" name="${key}">${escapeAttr(label)}</label>`;
  const warning = [...errors.slice(0,5).map(error => error.split(' "')[0]),
    ...[...plan.reasons].map(([key,r]) => lang("行 ","Row ") + r.first + " · " + key + " (" + r.count + ")")].join(" · ");
  const profileFields = restored ? Object.keys(restored).filter(key => profile[key] != null && profile[key] !== "") : [];
  const profileLabels = {name:t("profile.name"),heightCm:t("profile.height"),age:t("profile.age"),gender:t("profile.gender")};
  const repeated = [...plan.variants].filter(([,list])=>list.length>1);
  if (!plan.added && !plan.duplicates && !restored && !Object.keys(options).length)
    return setStatus(t("import.empty") + " " + warning, "error");
  const summary = t("import.preview").replace("{new}", plan.added)
    .replace("{same}", plan.duplicates).replace("{skip}", plan.skipped);
  openSheet(t("import.button"), `
    <p>${summary}</p>
    ${plan.skipped ? `<p class="helper">${t("import.skipped")} ${escapeAttr(warning)}</p>` : ""}
    ${plan.bmiWarnings.length ? `<p>${lang("BMI不整合のため空欄にします","Inconsistent BMI will be omitted")} (${plan.bmiWarnings.length}) ${plan.bmiWarnings.slice(0,5).join(", ")}</p>` : ""}
    ${plan.longNotes.size ? `<p>${lang("メモは100文字までです。中止してファイルを修正できます。","Notes over 100 characters will be shortened. Cancel to edit the file.")} ${[...plan.longNotes].slice(0,6).join(", ")} (${plan.longNotes.size})</p>` : ""}
    ${plan.skipped ? `<p>${lang("無効行","Invalid")} ${plan.skipped-plan.repeated} · ${lang("ファイル内重複","Repeated rows")} ${plan.repeated}</p>` : ""}
    ${repeated.map(([date,list])=>`<details><summary>${date} · ${lang("採用する記録","Choose entry")}</summary>
      ${list.map((r,i)=>`<label class="replace-option"><input type="radio" name="${date}" value="${i}" ${i===list.length-1?"checked":""}>${r.wt}kg · ${r.bf ?? "—"}% ${escapeAttr(r.note)}</label>`).join("")}</details>`).join("")}
    ${plan.duplicates ? choice("replace", t("import.replace")) + `<label class="replace-option"><input type="checkbox" name="preserve" checked>${lang("ファイルにない項目は端末の値を残す","Keep existing values for omitted fields")}</label>` : ""}
    ${restored ? choice("profile", lang("プロフィールを復元 ", "Restore profile ") + [restored.name,restored.heightCm && restored.heightCm+"cm",restored.age].filter(Boolean).join(" · ")) : ""}
    ${profileFields.length ? `<details><summary>${lang("個別に復元（上の一括選択を外す）","Restore individual fields (leave full restore off)")}</summary>
      ${profileFields.map(key=>choice("field-"+key,profileLabels[key]+" → "+restored[key])).join("")}</details>` : ""}
    ${Object.keys(options).map(key => choice(key, labels[key] + " → " + (options[key] ?? "—"))).join("")}
    ${settings ? `<p class="helper">${lang("通知設定は変更しません。","Notification settings stay unchanged.")}</p>` : ""}
  `, t("import.button"), fields => {
    if (session !== importSession || original !== state.records) return lang("履歴が変わりました。再度読み込んでください。","History changed. Please import again.");
    const replace = fields.has("replace");
    const count = plan.added + (replace ? plan.duplicates : 0);
    const selected = Object.entries(options).filter(([key]) => fields.has(key));
    const next = selected.length ? {...state.settings, ...Object.fromEntries(selected)} : null;
    const parts = profileFields.filter(key=>fields.has("field-"+key));
    const chosen = fields.has("profile") ? restored : parts.length ? {...state.profile,...Object.fromEntries(parts.map(k=>[k,restored[k]]))} : null;
    const selections = new Map(repeated.map(([date])=>[date, Number(fields.get(date))]));
    if (!count && !chosen && !next) return t("import.empty");
    if (!commitRecords(plan.merge(replace, selections, fields.has("preserve")), chosen, next)) return t("status.storageError");
    recordDateFrom = recordDateTo = recordSearchQuery = "";
    extraFilters = {sources:[]};
    pageIndex = 0;
    showUndoSnackbar(count ? t("import.csv.success").replace("{count}", count) : t("settings.saved"));
  });
}

async function readImport(event, csv) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  const current = ++importSession;
  if (file.size > 1024 * 1024 && !window.confirm(lang("大きなファイルを読み込みますか？","Read large file?") + " " + Math.ceil(file.size / 1024) + " KB")) return;
  if (file.size > 16 * 1024 * 1024) return setStatus(lang("16MB以下のファイルに分割してください。","Split the file into parts of 16 MB or less."),"error");
  try {
    const text = await file.text();
    if (current !== importSession) return;
    const data = csv ? parseCSVImport(text) : JSON.parse(text);
    if (!csv) {
      const status = inspectBackup(data);
      if (status === "unsupported") return setStatus(lang("未対応のバックアップ形式です。アプリの更新をご確認ください。","Unsupported backup version. Check for an app update."),"error");
      if (status === "invalid") return setStatus(t("import.invalid"),"error");
      if (status === "mismatch" && !window.confirm(lang("記録件数または期間が一致しません。ファイルの一部が欠けている可能性があります。読み取った件数で確認を続けますか？","Count or date range mismatch. Some records may be missing. Continue to preview?")+" "+data.records.length)) return;
    }
    if (!csv && data?.profile && data.records === undefined) data.records = [];
    if (!Array.isArray(data?.records)) return setStatus(t("import.invalid"), "error");
    previewImport(data.records, csv ? data.errors : [], csv ? undefined : data.profile, csv ? undefined : data.settings);
  } catch {
    if (current === importSession) setStatus(t("import.invalid"), "error");
  }
}

async function exportText() {
  if (!state.records.length) {
    setStatus(t("records.empty"), "error");
    return;
  }
  try {
    const lines = state.records.map((r) => {
      const bmiStr = r.bmi ? ` / ${t("bmi.title")}: ${r.bmi.toFixed(1)}` : "";
      const bfStr = r.bf ? ` / ${t("bodyFat.label")}: ${Number(r.bf).toFixed(1)}%` : "";
      const noteStr = r.note ? `  [${r.note}]` : "";
      const dow = t("day." + new Date(r.dt + "T00:00:00").getDay());
      return `${r.dt} (${dow})  ${r.wt.toFixed(1)}kg${bmiStr}${bfStr}  (${r.source})${noteStr}`;
    });
    const stats = calcStats(state.records, state.profile);
    const summaryLines = [];
    if (stats) {
      summaryLines.push("");
      summaryLines.push("=".repeat(48));
      summaryLines.push(`${t("chart.latest")}: ${stats.latestWeight.toFixed(1)}kg / ${t("chart.avg")}: ${stats.avgWeight.toFixed(1)}kg`);
      summaryLines.push(`${t("chart.min")}: ${stats.minWeight.toFixed(1)}kg / ${t("chart.max")}: ${stats.maxWeight.toFixed(1)}kg`);
      summaryLines.push(`${t("chart.change")}: ${stats.change > 0 ? "+" : ""}${stats.change.toFixed(1)}kg / ${t("summary.count")}: ${state.records.length}`);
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
  filename = filename.replace(/(\.[^.]+)$/, "-" + Date.now() + "$1");
  if (isNativePlatform && navigator.share) {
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
    image.height = canvas.height + offset;
    const ctx = image.getContext("2d");
    const dark = document.body.dataset.theme === "midnight";
    ctx.fillStyle = dark ? "#151629" : "#fff";
    ctx.fillRect(0,0,image.width,image.height);
    ctx.drawImage(canvas,0,offset);
    ctx.fillStyle = dark ? "#fff" : "#17213c";
    ctx.font = `${14 * scale}px system-ui`;
    const rows = chartWindow(state.records, chartPeriod, todayLocal());
    ctx.fillText(t("section.chart")+" (kg) · "+rows[0].dt+" – "+rows.at(-1).dt, 10*scale,22*scale,image.width-20*scale);
    ctx.fillText(app.querySelector(".chart-legend")?.innerText.replace(/\s+/g," ") || "",10*scale,45*scale,image.width-20*scale);
    const blob = await new Promise((resolve) => image.toBlob(resolve, "image/png"));
    if (!blob) { setStatus(t("share.error"), "error"); return; }
    if (navigator.share && navigator.canShare) {
      const file = new File([blob], "weight-chart.png", { type: "image/png" });
      const shareData = { files: [file] };
      if (navigator.canShare(shareData)) {
        await navigator.share(shareData);
        setStatus(t("share.done"));
        return;
      }
    }
    // Fallback: download
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `weight-chart-${todayLocal()}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(t("share.done"));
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

async function exportData() {
  const payload = backupPayload(state,app.querySelector("#backupMode").value);
  try {
    await downloadFile(JSON.stringify(payload, null, 2), `weight-rainbow-${todayLocal()}.json`, "application/json");
    setStatus(t("status.exported"));
  } catch (error) {
    if (error.name !== "AbortError") setStatus(t("export.error"), "error");
  }
}

async function resetData(all = false) {
  const msg = state.records.length
    ? `${t("confirm.reset")}\n\n(${recordCount(state.records.length)})`
    : t("confirm.reset");
  if (all === true) {
    if (!window.confirm(lang("記録、プロフィール、目標、通知、設定をすべて消去します。元に戻せません。","Erase all records, profile, goals, reminders and settings? This cannot be undone."))) return;
    if (blocked || conflict || savingReminder) return setStatus(t("status.storageError"), "error");
    try {
      stopCapture();
      if (isNativePlatform) await queueReminder(false);
      if (!persist({records:[], profile:createDefaultProfile(), settings:createDefaultSettings()}, ["records","profile","settings"])) {
        if (isNativePlatform && state.settings.reminderEnabled) await queueReminder(true, state.settings.reminderTime, state.settings.skipRecorded, true);
        return setStatus(t("status.storageError"), "error");
      }
      localStorage.removeItem(STORAGE_KEYS.firstLaunchDone);
      location.reload();
    } catch { setStatus(t("reminder.failed"), "error"); }
    return;
  }
  if (!window.confirm(msg)) return;
  stopCapture();

  if (!persist({records: [], profile: createDefaultProfile()}, ["records", "profile"])) {
    setStatus(t("status.storageError"), "error");
    return;
  }
  clearTimeout(undoTimer);
  lastUndoState = null;
  state = {
    ...loadState(),
    profile: createDefaultProfile(),
    settings: state.settings,
  };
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

function drawChart(chartRecords = chartWindow(state.records, chartPeriod, todayLocal())) {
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
  const trendForecast = calcTrendForecast(chartRecords);
  const forecastWidth = trendForecast?.forecast.length > 1 ? (width - 80) * 0.24 : 0;
  if (forecastWidth) weights.push(...trendForecast.forecast.map(p => p.weight));
  const min = Math.min(...weights) - 1;
  const max = Math.max(...weights) + 1;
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
  showLine("average", chartRecords.length >= 8);
  const toY = (weight) => height - padY - ((weight - min) / range) * (height - padY * 2);

  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, cs.getPropertyValue("--accent").trim() || "#ff5f6d");
  gradient.addColorStop(0.5, cs.getPropertyValue("--accent-2").trim() || "#7c3aed");
  gradient.addColorStop(1, cs.getPropertyValue("--accent-3").trim() || "#0ea5e9");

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
  const bmiZones = calcBMIZoneWeights(state.profile.heightCm);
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
  context.beginPath();
  chartRecords.forEach((record, index) => {
    const x = toX(index);
    const y = toY(record.wt);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.stroke();

  // Fill area under curve
  const fillGradient = context.createLinearGradient(0, 0, 0, height);
  fillGradient.addColorStop(0, (cs.getPropertyValue("--accent").trim() || "#ff5f6d") + "30");
  fillGradient.addColorStop(1, "transparent");
  context.fillStyle = fillGradient;
  context.beginPath();
  chartRecords.forEach((record, index) => {
    const x = toX(index);
    const y = toY(record.wt);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.lineTo(toX(chartRecords.length - 1), height - padY);
  context.lineTo(toX(0), height - padY);
  context.closePath();
  context.fill();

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

  // Only plot complete seven-observation windows.
  if (chartRecords.length >= 8) {
    const movingAvg = [];
    for (let i = 0; i < chartRecords.length; i++) {
      const windowSize = Math.min(7, i + 1);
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
      if (i < 6) return;
      const x = toX(i);
      const y = toY(avg);
      if (i === 6) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
    context.restore();
  }

  // Goal weight line
  const goalWeight = validateWeight(state.settings.goalWeight).weight;
  const goalVisible = Number.isFinite(goalWeight) && goalWeight >= min && goalWeight <= max;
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
    mark.hidden = false;
    mark.style.left = (canvas.offsetLeft + toX(selected)) + "px";
    mark.style.top = (canvas.offsetTop + toY(r.wt)) + "px";
    tip.textContent = `${r.dt} · ${r.wt}kg${r.bmi ? ` · BMI ${r.bmi}` : ""}${r.bf ? ` · ${t("bodyFat.label")} ${r.bf}%` : ""}${r.note ? " · " + Array.from(r.note).slice(0,42).join("") + (Array.from(r.note).length > 42 ? "…" : "") : ""}`;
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
    const cx = (e.touches ? e.touches[0].clientX : e.clientX) - canvas.getBoundingClientRect().left;
    const cy = e.clientY - canvas.getBoundingClientRect().top;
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
  return `${weight > 0 ? "+" : ""}${weight.toFixed(1)}kg`;
}

function escapeAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}


function saveGoal() {
  const raw = document.getElementById("goalWeight")?.value || "";
  const goalWeight = raw.trim() ? validateWeight(raw).weight : null;
  if (goalWeight === undefined) return setStatus(t("weight.range"), "error");
  const settings = {...state.settings, goalWeight};
  if (!persist({settings}, ["settings"])) return setStatus(t("status.storageError"), "error");
  state.settings = settings;
  goalDraft = goalWeight ?? "";
  setStatus(t("goal.saved"));
}

function queueReminder(enabled, time, skipRecorded, background = false) {
  const run = async () => {
    const ids = await configureReminder(LocalNotifications, enabled, time, t("app.title"), t("reminder.body"), {
    skipRecorded, background, recorded: state.records.some(r => r.dt === todayLocal()),
    });
    if (ids) await verifyReminders(LocalNotifications,enabled,skipRecorded,ids);
  };
  reminderQueue = reminderQueue.then(run, run);
  return reminderQueue;
}

async function checkReminderPermission() {
  const settings = state.settings;
  if (!settings.reminderEnabled || savingReminder || blocked || conflict) return;
  try {
    const granted = isNativePlatform
      ? (await LocalNotifications.checkPermissions()).display === "granted"
      : "Notification" in window && Notification.permission === "granted";
    if (state.settings !== settings || savingReminder) return;
    if (granted) {
      if (isNativePlatform) {
        await reminderQueue.catch(() => {});
        if (state.settings !== settings || savingReminder) return;
        await verifyReminders(LocalNotifications,true,settings.skipRecorded);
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
  if (!blocked && !conflict && !savingReminder && isNativePlatform && state.settings.reminderEnabled && state.settings.skipRecorded)
    queueReminder(true, state.settings.reminderTime, true, true).catch(() => setStatus(t("reminder.failed"), "error"));
}

async function restoreReminder() {
  const {reminderEnabled,reminderTime,skipRecorded} = state.settings;
  try {
    await queueReminder(reminderEnabled,reminderTime,skipRecorded);
  } catch { throw Error("rollback"); }
}

async function saveReminder() {
  if (savingReminder) return;
  if (reminderDraft.reminderEnabled && !reminderDraft.reminderTime)
    return setStatus(lang("通知時刻を入力してください。","Choose a reminder time."), "error");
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
        await queueReminder(enabled, time, skipRecorded);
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
    const settings = {...state.settings, reminderEnabled: enabled, reminderTime: time, skipRecorded};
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
    const targetTime = state.settings.reminderTime || "21:00";

    const target = new Date(todayStr + "T" + targetTime);
    const due = (previous <= target && now >= target) || currentTime === targetTime;
    previous = now;
    if (due && reminderNotified !== todayStr && Notification.permission === "granted") {
      reminderNotified = todayStr;
      const hasRecordToday = state.records.some((r) => r.dt === todayStr);
      if (!hasRecordToday) {
        new Notification(t("app.title"), {
          body: t("reminder.body"),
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
