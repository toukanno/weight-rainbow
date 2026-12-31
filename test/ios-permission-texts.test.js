import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;

const parseStrings = (text) => {
  const pair = /^"([^"\\]+)" = "((?:[^"\\]|\\.)+)";$/;
  const lines = text.split("\n").filter((line) => line.trim());
  // A single malformed line makes iOS drop the whole file, so reject it here.
  for (const line of lines) expect(line).toMatch(pair);
  const entries = lines.map((line) => line.match(pair).slice(1, 3));
  expect(new Set(entries.map(([key]) => key)).size).toBe(entries.length);
  return Object.fromEntries(entries);
};

const plist = Object.fromEntries(
  [...read("ios/App/App/Info.plist").matchAll(/<key>(\w+UsageDescription)<\/key>\s*<string>([^<]*)<\/string>/g)]
    .map((m) => [m[1], m[2]]),
);
const en = parseStrings(read("ios/App/App/en.lproj/InfoPlist.strings"));
const ja = parseStrings(read("ios/App/App/ja.lproj/InfoPlist.strings"));
const permissionKeys = (strings) => Object.keys(strings).filter((key) => key.endsWith("UsageDescription")).sort();

// iOS picks one of these files by the device language and falls back to
// Info.plist when a key is missing, so a missing key shows the wrong language.
describe("iOS permission texts", () => {
  it("covers Health, Face ID and the existing permissions", () => {
    expect(Object.keys(plist)).toEqual(expect.arrayContaining([
      "NSHealthShareUsageDescription",
      "NSHealthUpdateUsageDescription",
      "NSFaceIDUsageDescription",
      "NSCameraUsageDescription",
      "NSMicrophoneUsageDescription",
      "NSSpeechRecognitionUsageDescription",
    ]));
  });

  it("translates every permission into both languages", () => {
    expect(permissionKeys(en)).toEqual(Object.keys(plist).sort());
    expect(permissionKeys(ja)).toEqual(Object.keys(plist).sort());
  });

  it.each(Object.keys(plist))("keeps %s in one language per file", (key) => {
    expect(en[key]).not.toMatch(JAPANESE);
    expect(plist[key]).toBe(en[key]);
    expect(ja[key]).toMatch(JAPANESE);
    // Brand names such as "Face ID" are fine; an English sentence is not.
    expect(ja[key]).not.toMatch(/[A-Za-z]+(?: [A-Za-z]+){2,}/);
  });

  it("bundles both files with the app", () => {
    const project = read("ios/App/App.xcodeproj/project.pbxproj");
    expect(project).toContain("InfoPlist.strings in Resources */,");
    expect(project).toContain("path = en.lproj/InfoPlist.strings;");
    expect(project).toContain("path = ja.lproj/InfoPlist.strings;");
    expect(project).toContain("developmentRegion = en;");
  });
});
