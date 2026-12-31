import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { translations } from "../src/i18n.js";
import { calcBMIHistory, isUnderweight } from "../src/logic.js";

const read = (path) => readFileSync(path, "utf8");
const app = read("src/app.js");
const url = app.match(/const PRIVACY_POLICY_URL = "([^"]+)"/)[1];

it("links the privacy policy that App Store Connect uses and that covers Apple Health", () => {
  expect(app).toContain('href="${escapeAttr(PRIVACY_POLICY_URL)}"');
  expect(read("docs/app-store-connect-metadata.md")).toContain(`Privacy Policy URL: ${url}\n`);
  const page = read(url.replace("https://toukanno.github.io/weight-rainbow/", ""));
  expect(page).toContain("ヘルスケア");
  expect(page).toContain("Apple Health");
});

it("asks people to see a doctor and names a source for the BMI categories", () => {
  expect(app).toContain('${t("health.info.consult")}');
  expect(translations.ja["health.info.consult"]).toContain("医師に相談");
  expect(translations.en["health.info.consult"]).toContain("Talk to a doctor");
  const sources = [...app.match(/const BMI_SOURCES = \[([\s\S]*?)\n\];/)[1].matchAll(/\["([\w.]+)", "([^"]+)"\]/g)];
  expect(sources).toHaveLength(2);
  for (const [, key, link] of sources) {
    expect(new URL(link).hostname).toMatch(/(^|\.)who\.int$/);
    for (const language of ["ja", "en"]) expect(translations[language][key]).toContain("WHO");
  }
});

it("no longer shows the calorie estimate and keeps the saved positions of the other cards", () => {
  for (const language of ["ja", "en"])
    expect(Object.entries(translations[language]).filter(([key, text]) => /calorie|kcal|カロリー/i.test(key + text))).toEqual([]);
  expect(app).not.toMatch(/calorie|\bkcal/i);
  const cards = app.match(/function insightCards\(\) \{\n  return \[\n([\s\S]*?)\n  \];/)[1].split("\n");
  expect(cards).toHaveLength(39);
  expect(cards[3].trim()).toBe("[],");
  expect(cards[4]).toContain("renderBodyFatStats");
  expect(cards[37]).toContain("renderBMIHistory");
});

it("has the same translation keys in both languages", () => {
  expect(Object.keys(translations.en).sort()).toEqual(Object.keys(translations.ja).sort());
});

it.each([
  [[26, 25.5, 25], true],
  [[25, 20, 18.5], true],
  [[26, 20, 18.4], false],
  [[22, 21, 19], false],
])("calls BMI %j improving: %s", (bmis, expected) => {
  const records = bmis.map((bmi, i) => ({ dt: `2026-01-0${i + 1}`, wt: bmi * 3, bmi }));
  expect(calcBMIHistory(records).improving).toBe(expected);
});

// The iOS app always has text recognition, so entry.photoFallback is for the web. reminder.denied is unused.
it("does not mention a browser in messages that the iOS app shows", () => {
  for (const language of ["ja", "en"]) {
    const keys = Object.keys(translations[language]).filter((key) => /ブラウザ|browser/i.test(translations[language][key]));
    expect(keys).toEqual(["entry.photoFallback", "reminder.denied"]);
  }
  expect(app).toContain('const supportsTextDetection = isNativePlatform ||');
  expect(app).not.toContain('t("reminder.denied")');
});

it("uses the height first and the saved BMI as a fallback to find low weight", () => {
  expect(isUnderweight(50, 170)).toBe(true);
  expect(isUnderweight(60, "170", 17)).toBe(false);
  expect(isUnderweight(53.5, 170)).toBe(false);
  expect(isUnderweight(50, "", 17.3)).toBe(true);
  expect(isUnderweight(50, "", null)).toBe(false);
});

// Review this declaration before adding any encryption that the operating system does not provide.
it("declares only exempt encryption, which the system Web Crypto API provides", () => {
  expect(read("ios/App/App/Info.plist")).toMatch(/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  expect(read("src/backup.js")).not.toMatch(/^import /m);
  const { dependencies } = JSON.parse(read("package.json"));
  expect(Object.keys(dependencies).filter((name) => /crypt|cipher|aes|sodium|nacl|forge/i.test(name))).toEqual([]);
});
