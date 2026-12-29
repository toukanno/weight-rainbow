import {expect, it, vi} from "vitest";
import * as logic from "../src/logic.js";
import {backupPayload, inspectHistory, mergeSettings, planImport, restorableSettings} from "../src/history.js";
import {configureReminder} from "../src/reminder.js";

const row = (day, wt = 60) => ({dt:"2026-01-" + String(day).padStart(2,"0"), wt});
const gain = [row(1), row(2,61), row(3,62)];

it("treats gain and maintenance separately from loss", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026,0,3,12));
    expect(logic.calcGoalProgress(gain,65)).toMatchObject({percent:40,remaining:3});
    expect(logic.calcGoalPrediction(gain,65)).toMatchObject({achieved:false,days:3});
    expect(logic.calcGoalPrediction([...gain,row(4,59)],65)).toMatchObject({noTrend:true});
    expect(logic.calcGoalProgress(gain,60)).toMatchObject({percent:0,delta:2});
    expect(logic.calcGoalCountdown(gain,60).reached).toBe(false);
    expect(logic.calcGoalPrediction([row(1)],65).achieved).toBe(false);
  } finally { vi.useRealTimers(); }
});

it("excludes invalid height and underweight suggestions", () => {
  expect(logic.calculateBMI(65,999)).toBeNull();
  expect(logic.calcNextMilestones([row(1,57.5)],176)).toBeNull();
});

it("uses inclusive calendar windows and missing dates only", () => {
  const rows = Array.from({length:8},(_,i)=>row(i+1,i ? 60 : 79));
  expect(logic.calcTrendSummary(rows).changeKg).toBe(0);
  expect(logic.calcBestPeriod(rows)[7].count).toBe(7);
  expect(logic.calcBestPeriod(rows.map((r,i)=>row(i*2+1)))).toBeNull();
  expect(logic.calcRecordGaps([row(1),row(3)]).gaps).toEqual([{from:row(2).dt,to:row(2).dt,days:1}]);
  const tagged = rows.map((r,i)=>({...r,note:i%2 ? "#sleep" : "",wt:i%2 ? 61 : 60}));
  expect(logic.calcTagImpact(tagged)[0]).toMatchObject({avgChange:-1,count:3});
  expect(logic.calcTagImpact(tagged.filter((_,i)=>i!==2))).toBeNull();
});

it.each(["2026年12月","2026-12-25","-60","−６０kg","65 pounds","75lb","70ポンド","体脂肪率22%"])("does not pick %s", input=>{
  expect(logic.extractWeightCandidates(input)).toEqual([]);
});

it("keeps distinct numbers separate, selects kg and handles carry",()=>{
  expect(logic.extractWeightCandidates("65 22")).toEqual([65,22]);
  expect(logic.extractWeightCandidates("体脂肪率22% 体重72kg")).toEqual([72]);
  expect(logic.parseVoiceWeight("65 point 5")).toBe(65.5);
  expect(logic.pickerValue(65.99)).toEqual({weight:"66.0",pickerInt:66,pickerDec:0});
});

it("preserves original rows and flags invalid and duplicate dates",()=>{
  const raw = [row(1),row(1,65),{...row(2),bmi:"25"},row(32)];
  const checked = inspectHistory(raw);
  expect(checked).toMatchObject({invalid:1,duplicates:1});
  expect(checked.records).toEqual([row(1),row(1,65),{...row(2),bmi:null}]);
  expect(raw[2].bmi).toBe("25");
});

it("maps columns, retains headerless rows, and names bad fields",()=>{
  expect(logic.parseCSVImport("2026-01-01,65").records[0]).toMatchObject(row(1,65));
  expect(logic.parseCSVImport("date,BMI,weight\n2026-01-01,22,65").records[0]).toMatchObject(row(1,65));
  expect(logic.parseCSVImport("日付,体重,体脂肪率\n2026-01-01,65,abc")).toEqual({records:[],errors:["Row 2: bodyFat"]});
  expect(logic.parseCSVImport("date,weight,wt\n2026-01-01,65,64").records).toEqual([]);
});

it("reports BMI mismatches before replacing any rows",()=>{
  const plan = planImport([], [{...row(1),bmi:777},{...row(2),bmi:30}],row(3).dt,0,170);
  expect(plan.bmiWarnings).toEqual([row(1).dt,row(2).dt]);
  expect(plan.merge(false).map(r=>r.bmi)).toEqual([null,null]);
});

it("keeps tags intact and searches by displayed decimal",()=>{
  expect(logic.toggleNoteTag("#sleepy","sleep")).toBe("#sleepy #sleep");
  expect(logic.toggleNoteTag("a".repeat(96),"sleep")).toHaveLength(96);
  expect(logic.filterRecords(gain,"60.0")).toEqual([row(1)]);
});

it("skips a recorded day, restores it after undo and cancels all app slots",async()=>{
  const pending = new Map();
  const plugin = {
    checkPermissions:async()=>({display:"granted"}),
    schedule:async({notifications})=>notifications.forEach(n=>pending.set(n.id,n)),
    cancel:async({notifications})=>notifications.forEach(n=>pending.delete(n.id)),
  };
  const apply = recorded=>configureReminder(plugin,true,"21:30","App","Reminder",
    {now:new Date(2026,0,1,12),skipRecorded:true,recorded});
  await apply(false);
  expect(pending.size).toBe(48);
  await apply(true);
  expect(pending.size).toBe(47);
  expect([...pending.values()][0].schedule.at).toEqual(new Date(2026,0,2,21,30));
  await apply(false);
  expect(pending.size).toBe(48);
  await configureReminder(plugin,true,"22:00","App","Reminder");
  expect(pending.size).toBe(1);
  await configureReminder(plugin,false);
  expect(pending.size).toBe(0);
});

it("checks gain milestones, ties, weekday signs and spacing",()=>{
  expect(logic.calcGoalMilestones(gain,65).map(m=>m.reached)).toEqual([true,false,false,false]);
  expect(logic.calcPersonalBest([row(1,61),row(2),row(3)]).isNewLow).toBe(false);
  expect(logic.calcDayOfWeekChange(Array.from({length:8},(_,i)=>row(i+1)))).toMatchObject({bestDay:null,worstDay:null});
  expect(logic.validateWeight("6 5").valid).toBe(false);
  expect(planImport([], [{...row(1), bf:false}], row(2).dt).skipped).toBe(1);
});

it("ignores stale comparison dates and counts calendar days across DST",()=>{
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026,2,12,12));
    expect(logic.calcWeightComparison([row(21),{dt:"2026-03-12",wt:61}])).toBeNull();
    expect(logic.calcWeeklyRate([{dt:"2026-03-05",wt:61},{dt:"2026-03-12",wt:60}])).toMatchObject({totalDays:7,weeklyRate:-1});
  } finally { vi.useRealTimers(); }
});

it("preserves arithmetic noise in old records but rejects genuine excess precision",()=>{
  const rows = [row(1,78.80000000000001),row(2,78.801)];
  expect(inspectHistory(rows)).toMatchObject({records:[rows[0]],invalid:1});
  const plan = planImport([],rows,row(3).dt);
  expect(plan.skipped).toBe(1);
  expect(plan.merge(false)[0].wt).toBe(rows[0].wt);
});
it("validates imported BMI against the height on each record date",()=>{
  const rows=[{...row(1),wt:65,bmi:20.1},{...row(2),wt:65,bmi:22.5}];
  const heightOn=date=>date<row(2).dt?180:170;
  const plan=planImport([],rows,row(3).dt,0,heightOn);
  expect(plan.bmiWarnings).toEqual([]);
  expect(plan.merge(false).map(r=>r.bmi)).toEqual([20.1,22.5]);
  expect(planImport([],rows,row(3).dt,0,170).bmiWarnings).toEqual([row(1).dt]);
});
it("uses a goal baseline for progress but not as an observation in forecasts",()=>{
  vi.useFakeTimers().setSystemTime(new Date(2026,0,3,12));
  try {
  const base={...row(3),wt:70,synthetic:true};
  const one=[base,{...row(3),wt:65}];
  expect(logic.calcGoalProgress(one,60).percent).toBe(50);
  expect(logic.calcGoalPrediction(one,60)).toEqual({achieved:false,insufficient:true});
  const rows=[row(1),row(2),row(3)].map((r,i)=>({...r,wt:65-i/10}));
  const based=[{...rows[0],wt:70,synthetic:true},...rows];
  expect(logic.calcGoalPrediction(based,60).days).toBe(48);
  expect(logic.calcGoalCountdown(based,60).etaDays).toBe(48);
  expect(logic.calcGoalCountdown(based,60).pct).toBe(52);
  } finally { vi.useRealTimers(); }
});
it("round-trips user-written settings through a full backup",()=>{
  const settings={goalWeight:60,goalStart:row(1).dt,goalMode:"loss",goalBase:70,pausedGoal:null,
    goalHistory:[{start:row(1).dt,end:row(2).dt,target:62,reached:row(2).dt}],
    goalSteps:[{name:"half",wt:65,start:70,target:60,date:row(1).dt}],
    weekNotes:{[row(1).dt]:"note"},heights:[{dt:row(1).dt,cm:"180"}],events7:[{dt:row(2).dt,name:"trip"}]};
  const payload=JSON.parse(JSON.stringify(backupPayload({records:[row(1)],profile:{},settings},"all")));
  const {goalWeight,...rest}=settings;
  expect(mergeSettings({},restorableSettings(payload.settings,row(3).dt))).toEqual(rest);
});
it("rejects malformed settings and keeps local entries on restore",()=>{
  expect(restorableSettings(null,row(3).dt)).toEqual({});
  expect(restorableSettings({weekNotes:{bad:"x",[row(9).dt]:"future",[row(1).dt]:4},heights:[null,{dt:row(1).dt,cm:9}],
    events7:"x",goalBase:"70",goalMode:"other",goalHistory:[{start:"<b>",end:row(1).dt,target:60}]},row(3).dt)).toEqual({});
  const merged=mergeSettings({weekNotes:{[row(1).dt]:"local"},heights:[{dt:row(1).dt,cm:"170"}]},
    {weekNotes:{[row(2).dt]:"backup"},heights:[{dt:row(1).dt,cm:"171"}]});
  expect(merged).toEqual({weekNotes:{[row(1).dt]:"local",[row(2).dt]:"backup"},heights:[{dt:row(1).dt,cm:"171"}]});
});
