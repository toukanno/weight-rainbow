import { cp, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";

const root = process.cwd();
const output = resolve(root, "web");

async function main() {
  const work = await mkdtemp(resolve(root, ".prepare-"));
  const webDir = resolve(work, "next");
  const old = resolve(work, "previous");
  const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
  // esbuild bundles Capacitor's JS client. The native runtime supplies the
  // bridge, while the offline Excel module loads only for Excel import or export.
  try {
    await build({
      entryPoints: [resolve(root, "src/app.js")],
      bundle: true,
      format: "esm",
      outfile: resolve(webDir, "app.bundle.js"),
      define: { __RAINBOW_VERSION__: JSON.stringify(pkg.version) },
      external: ["./excel.js"],
      target: ["safari16", "chrome110"],
      minify: false,
      sourcemap: false,
    });

    await build({
      entryPoints: [resolve(root, "src/excel.js")],
      bundle: true,
      format: "esm",
      outfile: resolve(webDir, "excel.js"),
      target: ["safari16", "chrome110"],
      minify: true,
    });

    // Copy static assets
    const statics = ["manifest.webmanifest", "manifest.en.webmanifest", "assets"];
    await Promise.all(
      statics.map((entry) => cp(resolve(root, entry), resolve(webDir, entry), { recursive: true }))
    );

    // GitHub Pages serves the repository root, where the synced bundle is already
    // checked in. The standalone build must use its own newly generated bundle.
    const html = await readFile(resolve(root, "index.html"), "utf8");
    const script = '<script type="module" src="./ios/App/App/public/app.bundle.js"></script>';
    if (html.split(script).length !== 2) throw Error("Expected exactly one app module in index.html");
    const patched = html.replace(script, '<script type="module" src="./app.bundle.js"></script>');
    await writeFile(resolve(webDir, "index.html"), patched, "utf8");
    for (const file of [
      "app.bundle.js",
      "excel.js",
      "index.html",
      "manifest.webmanifest",
      "manifest.en.webmanifest",
      "assets/icon.svg",
      "assets/maskable.svg",
    ]) {
      if (!(await readFile(resolve(webDir, file))).length) throw Error("Empty output: " + file);
    }
  } catch (error) {
    await rm(work, { recursive: true, force: true });
    throw error;
  }
  let moved = false;
  try {
    await rename(output, old);
    moved = true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  try {
    await rename(webDir, output);
  } catch (error) {
    if (moved) await rename(old, output);
    throw error;
  }
  await rm(work, { recursive: true, force: true });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
