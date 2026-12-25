import {it,expect,vi,beforeAll,afterAll} from "vitest";
import * as l from "../src/logic.js";
import {selectHistory,historyPage,planImport,storeChanges} from "../src/history.js";
import {verifyReminders} from "../src/reminder.js";

beforeAll(()=>vi.useFakeTimers().setSystemTime(new Date(2026,11,26,12)));
afterAll(()=>vi.useRealTimers());
const r = (age,wt=70) => ({dt:"2026-12-"+String(26-age).padStart(2,"0"),wt});
const week = [r(7,88),r(6,70.1),r(3),r(0,69.4)];

it("RW-0698/0701/0702 uses elapsed days and distinguishes a flat series",()=>{
  expect(l.calcGoalProgress([r(1,71),r(0,70.06)],64).remaining).toBe(6.06);
  expect(l.calcGoalPrediction([r(10,71),r(0)],61).days).toBe(90);
  expect(l.calcGoalPrediction([r(10),r(0)],61).noTrend).toBe(true);
});
it("RW-0712/0756/0770/0771 excludes the eighth calendar day before rounding",()=>{
  expect(l.calcWeightStability(week).stdDev).toBe(.31);
  expect(l.calcWeightVelocity(week).week.change).toBe(-.7);
  expect(l.calcCalorieEstimate(week).week).toMatchObject({weightChange:-.7,totalKcal:-5390});
});
it("RW-0720/0723 header recognition and CR rows",()=>{
  expect(l.parseCSVImport("date,weight").errors).toEqual(["No data rows found"]);
  expect(l.parseCSVImport("date,bf,wt\r2026-12-25,20,70").records[0].bf).toBe(20);
});
it("RW-0747 tag impact uses the next day and two decimals",()=>{
  const rows=[70,69,70,69,70,70].map((wt,i)=>({...r(5-i,wt),note:i%2?"":"#exercise"}));
  expect(l.calcTagImpact(rows)[0].avgChange).toBe(-.67);
});
it("RW-0777 does not propose targets below the BMI floor",()=>{
  expect(l.calcNextMilestones([r(0,53.6)],170)).toBeNull();
});
it("RW-0780 month counts include empty months",()=>{
  const rows=Array.from({length:30},(_,i)=>({dt:"2026-0"+(1+Math.floor(i/5))+"-0"+(i%5+1),wt:70}));
  expect(l.calcSeasonality(rows).counts).toEqual([5,5,5,5,5,5,0,0,0,0,0,0]);
});
it("RW-0783/0784 ties and first day of an interval",()=>{
  const rows=Array.from({length:14},(_,i)=>({dt:"2025-01-"+String(6+i).padStart(2,"0"),wt:80-i}));
  expect(l.calcDayOfWeekChange(rows)).toMatchObject({bestDay:0,counts:[2,1,2,2,2,2,2]});
});
it("RW-0821 a tie is not a new maximum",()=>{
  expect(l.calcPersonalBest([r(2),r(1,65),r(0)]).isNewHigh).toBe(false);
});
it("RW-0832–0835 rounds after aggregating both periods",()=>{
  const rows=[r(8,70.56),r(3,70.06),r(2,70.06),r(1,70.06),r(0,70.86)];
  expect(l.calcPeriodComparison(rows).weekly).toMatchObject({previous:{avg:70.6},current:{min:70.1,max:70.9,avg:70.3}});
});
it("RW-0868 independent flags for flat trend and interrupted streak",()=>{
  const rows=Array.from({length:8},(_,i)=>r(14-i*2));
  expect(l.generateAICoachReport(rows,{},65).risks).toEqual(["flatTrend","inconsistent"]);
});
it("RW-0913/0923 missing values do not generate zero points",()=>{
  for (const fn of [l.calcBMITrend,l.calcBodyFatTrend]) expect(fn([r(1),r(0)]).points).toEqual([]);
});
it("preserves missing fields only for the selected duplicate, including CSV",()=>{
  const old={...r(0),bf:21,note:"local"};
  const rows=l.parseCSVImport("date,wt\n2026-12-26,67").records;
  const plan=planImport([old],[...rows,{...r(0),note:""},null],old.dt);
  expect(plan.repeated).toBe(1);
  expect(plan.reasons.get("date").count).toBe(1);
  expect(plan.merge(true,new Map([[old.dt,0]]),true)[0]).toMatchObject({wt:67,note:"local",bf:21});
  expect(plan.merge(true,new Map(),true)[0].note).toBe("");
});
it("warns about long notes and never cuts a surrogate in half",()=>{
  const note="a".repeat(99)+"🌈";
  const plan=planImport([],[{...r(0),note}],r(0).dt);
  expect(plan.longNotes.has(r(0).dt)).toBe(true);
  expect(plan.merge(false)[0].note).toBe("a".repeat(99));
});
it("reports a failed rollback to the storage protection UI",()=>{
  const fail=vi.fn();
  const storage={getItem:()=>null,setItem:k=>{if(k==="two") throw Error()},removeItem:()=>{throw Error()}};
  expect(storeChanges(storage,{one:1,two:2},fail)).toBe(false);
  expect(fail).toHaveBeenCalledWith(["one"]);
});
it("averages recording hours across midnight",()=>{
  expect(l.calcRecordingTimeStats([23,0,1].map(h=>({createdAt:new Date(2026,11,26,h).toISOString()}))).avgHour).toBe(0);
});
it("combines inclusive bounds with source, note and missing fat filters without mutating dates",()=>{
  const rows=[{...r(2),note:"   "},{...r(1),bf:20,source:"voice"},{...r(0,70.1),bf:22,source:"photo"}];
  expect(selectHistory(rows,{sources:["photo","voice"],wMin:"70",wMax:"70.1",bMax:"20"})).toEqual([rows[1]]);
  expect(selectHistory(rows,{sources:[],emptyFat:true,note:"no"})).toEqual([rows[0]]);
  expect(historyPage(rows,0,3,"light")).toEqual([rows[1],rows[0],rows[2]]);
  expect(rows[0].dt).toBe("2026-12-24");
});
it("detects missing or extra pending reminders and ignores unrelated IDs",async()=>{
  const plugin={getPending:async()=>({notifications:[{id:1},{id:90401}]})};
  await verifyReminders(plugin,true,false,[90401]);
  await expect(verifyReminders(plugin,true,true,[90402])).rejects.toThrow("pending");
  await expect(verifyReminders(plugin,false,false,[])).rejects.toThrow("pending");
});
it("validates version, missing rows, dates and optional profile in backups",async()=>{
  const {backupPayload,inspectBackup}=await import("../src/history.js");
  const state={records:week,profile:{name:"private",heightCm:170},settings:{theme:"forest"}};
  expect(inspectBackup(state)).toBe("legacy");
  const copy=backupPayload(state,"records");
  expect(copy.profile).toBeUndefined();
  expect(copy.settings).toBeUndefined();
  expect(inspectBackup(copy)).toBe("ok");
  expect(inspectBackup({...copy,formatVersion:2})).toBe("unsupported");
  expect(inspectBackup({...copy,records:week.slice(1)})).toBe("mismatch");
  expect(inspectBackup({...copy,first:null})).toBe("mismatch");
  expect(backupPayload(state,"omitName").profile).toEqual({heightCm:170});
  expect(state.profile.name).toBe("private");
});
