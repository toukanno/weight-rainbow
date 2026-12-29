import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// 1.1 removed the unconfigured Google Drive backup on every platform.
// Keep it out of iOS builds (App Store Guideline 2.1 dead-feature risk).
describe("Google Drive backup stays removed", () => {
  it.each([
    "src/app.js",
    "index.html",
    "ios/App/App/public/app.bundle.js",
    "ios/App/App/public/index.html",
  ])("%s has no Drive buttons, client ID or Google scripts", (path) => {
    expect(read(path)).not.toMatch(
      /google-backup|google-restore|__GOOGLE_CLIENT_ID__|accounts\.google\.com|googleapis\.com/,
    );
  });
});
