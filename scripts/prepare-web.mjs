import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "esbuild";

const root = process.cwd();
const webDir = resolve(root, "web");

async function main() {
  await rm(webDir, { recursive: true, force: true });
  await mkdir(webDir, { recursive: true });

  // Bundle src/app.js with all bare imports resolved
  await build({
    entryPoints: [resolve(root, "src/app.js")],
    bundle: true,
    format: "esm",
    outfile: resolve(webDir, "app.bundle.js"),
    // Capacitor core is injected by the native bridge at runtime.
    // Mark it (and its plugins) as external so we provide a thin shim instead.
    external: [],
    target: ["safari16", "chrome110"],
    minify: false,
    sourcemap: false,
  });

  // Copy static assets
  const statics = ["manifest.webmanifest", "assets"];
  await Promise.all(
    statics.map((entry) =>
      cp(resolve(root, entry), resolve(webDir, entry), { recursive: true }),
    ),
  );

  // GitHub Pages serves the repository root, where the synced bundle is already
  // checked in. The standalone build must use its own newly generated bundle.
  const html = await readFile(resolve(root, "index.html"), "utf8");
  const pagesEntry = '<script type="module" src="./ios/App/App/public/app.bundle.js"></script>';
  if (!html.includes(pagesEntry)) throw new Error("Missing GitHub Pages bundle entry in index.html");
  const patched = html.replace('    <script src="https://accounts.google.com/gsi/client" async defer></script>', "").replace(
    pagesEntry,
    '<script type="module" src="./app.bundle.js"></script>',
  );
  await writeFile(resolve(webDir, "index.html"), patched, "utf8");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
