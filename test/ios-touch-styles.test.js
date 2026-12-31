import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("index.html", "utf8").match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, "");

it("applies hover styles only on devices with a pointer", () => {
  // iOS leaves :hover on whatever sits under the last tap, which looks like a selected tag.
  const stack = [];
  const unguarded = [];
  for (const [, prelude, brace] of css.matchAll(/([^{}]*)([{}])/g)) {
    if (brace === "}") {
      stack.pop();
      continue;
    }
    const rule = prelude.split(";").pop().trim();
    if (rule.includes(":hover") && !stack.some((parent) => /^@media.*\(hover:\s*hover\)/.test(parent))) unguarded.push(rule);
    stack.push(rule);
  }
  expect(stack).toEqual([]);
  expect(unguarded).toEqual([]);
});

it("turns off the native date control, which overflows its card on iOS", () => {
  const rule = css.match(/input:is\(\[type="date"\], \[type="time"\], \[type="month"\]\)\s*\{([^}]*)\}/)?.[1];
  expect(rule).toMatch(/-webkit-appearance:\s*none/);
  expect(rule).toMatch(/min-width:\s*0/);
});

it("covers the strip behind the iOS status bar while the page scrolls", () => {
  const rule = css.match(/body::before\s*\{([^}]*)\}/)?.[1];
  expect(rule).toMatch(/position:\s*fixed/);
  expect(rule).toMatch(/height:\s*env\(safe-area-inset-top, 0px\)/);
  expect(rule).toMatch(/pointer-events:\s*none/);
});

it("leaves the safe area to the page, so iOS does not add it a second time", () => {
  // The body pads itself with env(safe-area-inset-*). Any other value lets the scroll view add the same inset on some launches.
  expect(JSON.parse(readFileSync("capacitor.config.json", "utf8")).ios.contentInset).toBe("never");
  const body = css.match(/\n\s*body\s*\{([^}]*safe-area-inset-top[^}]*)\}/)?.[1];
  expect(body).toMatch(/padding:\s*env\(safe-area-inset-top, 0\)\s*env\(safe-area-inset-right, 0\)\s*env\(safe-area-inset-bottom, 0\)\s*env\(safe-area-inset-left, 0\)/);
});
