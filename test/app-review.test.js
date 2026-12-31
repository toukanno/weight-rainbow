import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { translations } from "../src/i18n.js";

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
