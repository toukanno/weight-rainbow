import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const html = readFileSync("index.html", "utf8");
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, "");
const flag = html.match(/<script>(.*classList\.add\("web"\).*)<\/script>/)[1];

const classesFor = (Capacitor) => {
  const classes = [];
  new Function("window", "document", flag)({ Capacitor }, { documentElement: { classList: { add: (name) => classes.push(name) } } });
  return classes;
};

it("uses the web look in a browser and leaves the iOS app alone", () => {
  expect(classesFor(undefined)).toEqual(["web"]);
  expect(classesFor({ isNativePlatform: () => false })).toEqual(["web"]);
  expect(classesFor({ isNativePlatform: () => true })).toEqual([]);
});

const luminance = (hex) => {
  const [r, g, b] = hex.match(/\w\w/g).map((part) => {
    const value = parseInt(part, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

it("keeps white text readable on every first-visit button", () => {
  const rules = [...css.matchAll(/html\.web body\[data-theme\] \.lang-modal-buttons button(?:\[[^\]]+\])?\s*\{([^}]*)\}/g)];
  const colors = rules.flatMap(([, body]) => body.match(/background:[^;]*/)?.[0].match(/#\w{6}/g) ?? []);
  expect(colors).toHaveLength(5);
  for (const color of colors) expect(1.05 / (luminance(color) + 0.05), color).toBeGreaterThanOrEqual(4.5);
});
