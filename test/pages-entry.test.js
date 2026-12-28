import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { expect, it } from "vitest";

it("loads a self-contained module from the GitHub Pages project path", async () => {
  const html = readFileSync("index.html", "utf8");
  const scripts = [...html.matchAll(/<script type="module" src="([^"]+)">/g)];
  expect(scripts.map((match) => match[1])).toEqual(["./ios/App/App/public/app.bundle.js"]);
  const result = await build({
    entryPoints: [scripts[0][1]],
    bundle: true,
    packages: "external",
    format: "esm",
    metafile: true,
    write: false,
  });
  expect(Object.keys(result.metafile.inputs)).toEqual(["ios/App/App/public/app.bundle.js"]);
  expect(Object.values(result.metafile.outputs).flatMap((out) => out.imports)).toEqual([]);
});

it("keeps the checked-in Pages bundle in sync with the app source", async () => {
  const fresh = await build({
    entryPoints: ["src/app.js"],
    bundle: true,
    format: "esm",
    target: ["safari16", "chrome110"],
    preserveSymlinks: true,
    write: false,
  });
  const deployed = readFileSync("ios/App/App/public/app.bundle.js", "utf8");
  expect(deployed === fresh.outputFiles[0].text, "Run npm run native:sync and commit the updated bundle").toBe(true);
});
