import { avg, groups, daysBetween, shift, monday, tagsOf, splitHistory, readingGroup } from "./review.js";
import { calcTrendForecast, calcStreakBadges, calcNoteWordFrequency, isValidISODate, recentRange, WEIGHT_RANGE } from "./logic.js";

const round = (n) => Math.round(n * 100) / 100;
const average = (list) => avg(list.map((r) => r.wt));
const change = (list) => (list.length > 1 ? round(list.at(-1).wt - list[0].wt) : "—");
function spread(list) {
  const mean = average(list);
  return round(Math.sqrt(list.reduce((s, r) => s + (r.wt - mean) ** 2, 0) / list.length));
}
const pct = (a, b) => (b ? round((100 * a) / b) + "%" : "—");
const classify = (rows, key) =>
  [...groups(rows, key)].map(([id, list]) => [
    id,
    list.length,
    average(list),
    list[0].wt,
    list.at(-1).wt,
    change(list),
  ]);
export function reportTables(rows, kind, today, lang, dayName, prefs = {}) {
  if (!rows.length) return [];
  const reports = [];
  const add = (title, labels, data) => {
    if (data.length) reports.push({ title, labels, data });
  };
  const first = rows[0],
    last = rows.at(-1);
  const count = lang("件数", "Count"),
    date = lang("日付", "Date"),
    mean = lang("平均", "Mean"),
    difference = lang("変化", "Change");
  const columns = [lang("期間", "Period"), count, mean, lang("最初", "First"), lang("最後", "Last"), difference];
  const week = monday(today);
  const since = (day) => rows.filter((r) => r.dt >= day && r.dt <= today);
  const deltas = rows
    .slice(1)
    .map((r, i) => ({ dt: r.dt, gap: daysBetween(rows[i].dt, r.dt), wt: round(r.wt - rows[i].wt) }));
  if (kind === "month") {
    const months = splitHistory(rows).reverse();
    add(
      lang("月別 (kg)", "Monthly (kg)"),
      [...columns, lang("最小", "Low"), lang("最大", "High")],
      months.map((m) => [m.month, m.n, m.avg, m.first, m.last, round(m.last - m.first), m.min, m.max])
    );
    add(
      lang("月内の平均 (kg)", "Monthly thirds (kg)"),
      [columns[0], "1–10", "11–20", "21–"],
      [...groups(rows, (r) => r.dt.slice(0, 7))]
        .reverse()
        .map(([month, list]) => [
          month,
          ...[0, 1, 2].map(
            (i) => average(list.filter((r) => Math.min(2, Math.floor((+r.dt.slice(8) - 1) / 10)) === i)) ?? "—"
          ),
        ])
    );
    add(
      lang("四半期 (kg)", "Quarterly (kg)"),
      columns,
      classify(rows, (r) => r.dt.slice(0, 4) + " Q" + Math.ceil(+r.dt.slice(5, 7) / 3)).reverse()
    );
    add(
      lang("同じ月の比較 (kg)", "Compare across years (kg)"),
      [lang("月", "Month"), lang("年", "Year"), mean, count],
      [...months]
        .sort((a, b) => a.month.slice(5).localeCompare(b.month.slice(5)))
        .map((m) => [m.month.slice(5), m.month.slice(0, 4), m.avg, m.n])
    );
  }
  if (kind === "week") {
    add(
      lang("週別 (kg)・月曜始まり", "Weekly (kg) from Monday"),
      columns,
      classify(rows, (r) => monday(r.dt)).reverse()
    );
    const same = rows.filter((r) => r.dt >= shift(week, -7) && r.dt <= shift(today, -7));
    add(lang("同じ曜日まで (kg)", "Through the same weekday (kg)"), columns, [
      ...classify(since(week), () => week),
      ...classify(same, () => shift(week, -7)),
    ]);
    const span = daysBetween(first.dt, today) + 1;
    add(
      lang("曜日別", "By weekday"),
      [lang("曜日", "Day"), count, lang("記録率", "Coverage"), "kg"],
      Array.from({ length: 7 }, (_, i) => {
        const list = rows.filter((r) => new Date(r.dt).getUTCDay() === i);
        const total = Math.floor(span / 7) + Number((i + 7 - new Date(first.dt).getUTCDay()) % 7 < span % 7);
        return [dayName(i), list.length, pct(list.length, total), average(list) ?? "—"];
      })
    );
  }
  if (kind === "details") {
    const data = rows.filter((r) => r.measured);
    const span = circularSpread(data);
    if (span != null)
      add(
        lang("測定時刻を含む最短の時間幅", "Smallest time span covering measurement times"),
        [count, lang("分", "Minutes")],
        [[data.length, span]]
      );
    add(
      lang("測定時刻別 (kg)", "By measurement hour (kg)"),
      columns,
      classify(data, (r) => r.measured.slice(0, 2) + ":00").sort((a, b) => a[0].localeCompare(b[0]))
    );
    add(lang("移動平均の交差 (kg)", "Moving average crossings (kg)"), [date, "7", "14"], crossings(rows));
    if (!prefs.noForecast)
      add(
        lang("過去時点での再試算 (kg)", "Historical forecasts (kg)"),
        [lang("基準", "As of"), date, lang("推定", "Estimate"), "kg", "Δ"],
        forecastChecks(rows).reverse()
      );
    if (prefs.goalStart)
      add(
        lang("目標設定後 (kg)", "Since goal start (kg)"),
        columns,
        classify(since(prefs.goalStart), () => prefs.goalStart)
      );
    if (prefs.band) {
      const { low, high } = prefs.band;
      const { data, run } = bandStats(rows, low, high);
      add(
        low +
          " – " +
          high +
          " kg · " +
          lang("最終記録日まで。空白でリセット", "Through last entry. Gaps reset streak"),
        ["<", lang("範囲内", "Inside"), ">", lang("連続日", "Streak"), date],
        [[...data, run, last.dt]]
      );
    }
    const allowed = prefs.reminderDays?.length ? prefs.reminderDays : [1, 2, 3, 4, 5];
    const days = daysBetween(first.dt, today) + 1;
    const total =
      Math.floor(days / 7) * allowed.length +
      Array.from({ length: days % 7 }, (_, i) =>
        allowed.includes((new Date(first.dt).getUTCDay() + i) % 7)
      ).filter(Boolean).length;
    const matches = rows.filter((r) => allowed.includes(new Date(r.dt).getUTCDay())).length;
    add(
      lang("指定曜日の記録率", "Coverage on selected weekdays"),
      [date, count, lang("対象日", "Eligible days"), "%"],
      [[allowed.map(dayName).join(" "), matches, total, pct(matches, total)]]
    );
  }
  if (kind === "notes") {
    const tags = new Map();
    for (const row of rows)
      for (const tag of tagsOf([row.note, ...(row.tags || [])].join(" "))) tags.set(tag, (tags.get(tag) || 0) + 1);
    add(
      lang("タグを使った日数", "Tagged days"),
      [lang("タグ", "Tag"), count],
      [...tags].sort((a, b) => b[1] - a[1])
    );
    add(
      lang("メモの頻出語", "Frequent words"),
      [lang("語", "Word"), count],
      (calcNoteWordFrequency(rows)?.words || []).map(({ text, count }) => [text, count])
    );
    const times = rows.filter((r) => r.createdAt && Number.isFinite(Date.parse(r.createdAt)));
    add(
      lang("作成時刻別 (kg)", "By entry creation time (kg)"),
      columns,
      classify(times, (r) => String(new Date(r.createdAt).getHours()).padStart(2, "0") + ":00").sort((a, b) =>
        a[0].localeCompare(b[0])
      )
    );
    const notes = rows.filter((r) => r.note?.trim()).length,
      fat = rows.filter((r) => Number.isFinite(r.bf)).length;
    add(
      lang("入力状況", "Completion"),
      ["", count, "%"],
      [
        [lang("メモ", "Note"), notes, pct(notes, rows.length)],
        [lang("体脂肪率", "Body fat"), fat, pct(fat, rows.length)],
      ]
    );
  }
  if (kind === "changes") {
    const sorted = [...deltas].sort((a, b) => Math.abs(b.wt) - Math.abs(a.wt));
    add(
      lang("前回差の大きい順 (kg)", "Largest absolute changes (kg)"),
      [date, difference, lang("間隔（日）", "Gap days"), lang("要確認", "Check")],
      sorted.map((r) => [r.dt, r.wt, r.gap, Math.abs(r.wt) >= 2 ? "⚑" : ""])
    );
    const bins = [
      ...groups(
        deltas.filter((r) => r.gap === 1),
        (r) => Math.floor(r.wt * 2) / 2
      ),
    ].sort(([a], [b]) => a - b);
    add(
      lang("連続日の増減分布 (kg)", "Daily change distribution (kg)"),
      ["≥", "<", count],
      bins.map(([k, g]) => [k, k + 0.5, g.length])
    );
    add(
      lang("期間ごとのペースとばらつき", "Rate and spread"),
      [lang("日数", "Days"), count, difference, "kg / " + lang("日", "day"), "σ kg", "%"],
      [7, 14, 30, 90, 180, 365]
        .map((n) => {
          const list = since(shift(today, 1 - n));
          if (list.length < 2) return null;
          return [
            n,
            list.length,
            change(list),
            round(change(list) / daysBetween(list[0].dt, list.at(-1).dt)),
            spread(list),
            pct(change(list), list[0].wt),
          ];
        })
        .filter(Boolean)
    );
    for (const width of [0.5, 1]) {
      const histogram = [...groups(rows, (r) => Math.floor(r.wt / width) * width)].sort(([a], [b]) => a - b);
      add(
        lang("体重分布", "Distribution") + " · " + width + " kg",
        ["≥", "<", count],
        histogram.map(([a, list]) => [a, a + width, list.length])
      );
    }
    const runs = [];
    for (const r of deltas) {
      if (r.gap !== 1) continue;
      const sign = Math.sign(r.wt),
        prior = runs.at(-1);
      if (prior && prior.sign === sign && shift(prior.end, 1) === r.dt) {
        prior.end = r.dt;
        prior.n++;
        prior.sum += r.wt;
      } else runs.push({ start: shift(r.dt, -1), end: r.dt, sign, n: 1, sum: r.wt });
    }
    add(
      lang("同じ方向の連続日", "Consecutive changes"),
      [columns[3], columns[4], lang("回", "Steps"), "kg"],
      runs
        .reverse()
        .filter((r) => r.n > 1)
        .map((r) => [r.start, r.end, r.n, round(r.sum)])
    );
  }
  if (kind === "habits") {
    const badges = calcStreakBadges(rows);
    const stops = [1, 10, 30, 50, 100, 180, 365, 730, 1000];
    for (let n = 1500; n <= rows.length; n += 500) stops.push(n);
    const points = stops.filter((n) => n <= rows.length).map((n) => [n, rows[n - 1].dt]);
    add(lang("節目の年表", "Milestone timeline"), [count, date], points);
    add(
      lang("週ごとの記録目標", "Weekly goal"),
      [columns[0], count, lang("目標", "Goal"), "%"],
      prefs.weeklyTarget > 0
        ? [...groups(rows, (r) => monday(r.dt))]
            .reverse()
            .map(([k, list]) => [k, list.length, prefs.weeklyTarget, pct(list.length, +prefs.weeklyTarget)])
        : []
    );
    for (const [key, list] of groups(rows, (r) => r.dt.slice(0, 4))) {
      if (key === first.dt.slice(0, 4)) continue;
      const dt = key + first.dt.slice(4),
        anniversary = Number.isNaN(Date.parse(dt)) ? dt : new Date(dt).toISOString().slice(0, 10);
      if (anniversary <= today)
        add(
          lang("記録開始の周年（2月29日は平年3月1日）", "Anniversary (Feb 29 moves to March 1)"),
          [date, lang("年", "Years"), lang("その年の件数", "Entries that year")],
          [[anniversary, +key - Number(first.dt.slice(0, 4)), list.length]]
        );
    }
    add(
      lang("連続日数", "Streak milestones"),
      [lang("日数", "Days"), lang("達成", "Earned")],
      (badges?.badges || []).map((b) => [b.days, b.earned ? b.icon : "—"])
    );
    const next =
      [1, 10, 30, 50, 100, 180, 365, 730, 1000].find((n) => n > rows.length) ||
      Math.ceil((rows.length + 1) / 500) * 500;
    add(lang("次の節目", "Next milestone"), [count, lang("残り", "Remaining")], [[next, next - rows.length]]);
    const past = rows.find((r) => r.dt === +last.dt.slice(0, 4) - 1 + last.dt.slice(4));
    if (past)
      add(
        lang("1年前の同日", "Year ago"),
        [date, "kg", difference],
        [
          [past.dt, past.wt, "—"],
          [last.dt, last.wt, round(last.wt - past.wt)],
        ]
      );
  }
  return reports;
}

// Every window is inclusive and anchored on a calendar day, not on row count.
export function periodComparison(rows, a, b, n) {
  return [a, b].map((from) => {
    const to = shift(from, n - 1),
      list = rows.filter((r) => r.dt >= from && r.dt <= to);
    return { from, to, count: list.length, delta: change(list), mean: average(list) };
  });
}

// Only use explicitly assigned readings. A timestamp or an unassigned daily
// weight doesn't establish whether the reading was a morning or evening one.
export function pairedReadingReport(rows, today, period = "30") {
  const from = period === "all" ? "" : recentRange(today, Number(period)).from;
  const dates = new Map();
  const valid = (kg) => Number.isFinite(kg) && kg >= WEIGHT_RANGE.min && kg <= WEIGHT_RANGE.max;
  for (const row of rows) {
    if (typeof row?.dt !== "string" || !isValidISODate(row.dt) || row.dt < from || row.dt > today) continue;
    // Don't silently pick one of two conflicting records from a damaged backup.
    dates.set(row.dt, dates.has(row.dt) ? null : row);
  }

  const pairs = [];
  const counts = { amOnly: 0, pmOnly: 0, unassigned: 0, excluded: 0 };
  let amSum = 0, pmSum = 0;
  for (const row of dates.values()) {
    if (!row || !valid(row.wt) || (row.alternate != null && !valid(row.alternate.wt))) {
      counts.excluded++;
      continue;
    }
    const group = readingGroup(row);
    if (group !== "paired") {
      counts[group]++;
      continue;
    }
    // Store both sums in hundredths to keep signed differences symmetric.
    const am = Math.round(100 * (row.period === "am" ? row.wt : row.alternate.wt));
    const pm = Math.round(100 * (row.period === "pm" ? row.wt : row.alternate.wt));
    amSum += am;
    pmSum += pm;
    pairs.push({ dt: row.dt, am: am / 100, pm: pm / 100, delta: (pm - am) / 100 });
  }
  pairs.sort((a, b) => b.dt.localeCompare(a.dt));
  const mean = (total) => {
    const rounded = Math.round(Math.abs(total) / pairs.length);
    return rounded === 0 ? 0 : Math.sign(total) * rounded / 100;
  };
  return {
    from,
    to: today,
    pairs,
    ...counts,
    means: pairs.length ? { am: mean(amSum), pm: mean(pmSum), delta: mean(pmSum - amSum) } : null,
  };
}

export function stableRanges(rows, n, limit) {
  const result = [];
  for (let i = n - 1; i < rows.length; i++) {
    const first = rows[i - n + 1],
      last = rows[i];
    if (daysBetween(first.dt, last.dt) !== n - 1) continue;
    const values = rows.slice(i - n + 1, i + 1).map((r) => r.wt);
    const span = round(Math.max(...values) - Math.min(...values));
    if (span <= limit) result.push([first.dt, last.dt, span]);
  }
  return result;
}
export function bandStats(rows, low, high) {
  const data = [0, 0, 0];
  let run = 0,
    previous;
  for (const r of rows) {
    const group = r.wt < low ? 0 : r.wt > high ? 2 : 1;
    data[group]++;
    run = group === 1 ? (previous && daysBetween(previous, r.dt) === 1 ? run + 1 : 1) : 0;
    previous = r.dt;
  }
  return { data, run };
}
export function circularSpread(rows) {
  const minutes = rows
    .filter((r) => r.measured)
    .map((r) => Number(r.measured.slice(0, 2)) * 60 + Number(r.measured.slice(3)))
    .sort((a, b) => a - b);
  if (minutes.length < 2) return null;
  return 1440 - Math.max(...minutes.map((x, i) => (minutes[i + 1] ?? minutes[0] + 1440) - x));
}
export function crossings(rows) {
  const result = [];
  let prev;
  for (let i = 13; i < rows.length; i++) {
    const a = average(rows.slice(i - 6, i + 1)),
      b = average(rows.slice(i - 13, i + 1));
    if (prev && (a - b) * prev < 0) result.push([rows[i].dt, a, b]);
    if (a !== b) prev = a - b;
  }
  return result;
}
export function forecastChecks(rows) {
  // Each fit uses only readings available at the preceding observation.
  const result = [];
  for (let i = 7; i < rows.length; i++) {
    const prior = rows[i - 1],
      current = rows[i],
      gap = daysBetween(prior.dt, current.dt);
    if (gap > 14) continue;
    const forecast = calcTrendForecast(rows.slice(Math.max(0, i - 14), i), gap, prior.dt);
    const expected = forecast?.forecast.at(-1);
    if (expected?.dayOffset === gap)
      result.push([prior.dt, current.dt, expected.weight, current.wt, round(current.wt - expected.weight)]);
  }
  return result;
}
