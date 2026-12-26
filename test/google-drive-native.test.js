import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const appSource = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");

describe("Google Drive backup on native (iOS)", () => {
  it("removes Drive buttons instead of binding them on native", () => {
    expect(appSource).toContain(
      "app.querySelectorAll('[data-action=\"google-backup\"], [data-action=\"google-restore\"]').forEach((b) => b.remove())",
    );
  });

  it("never reads a Google client ID on native, so auth stays unconfigured", () => {
    expect(appSource).toContain(
      'const GOOGLE_CLIENT_ID = isNativePlatform ? "" : window.__GOOGLE_CLIENT_ID__ || "";',
    );
  });

  it("keeps the web binding for non-native platforms", () => {
    expect(appSource).toContain(
      "app.querySelector('[data-action=\"google-backup\"]')?.addEventListener(\"click\", googleBackup)",
    );
  });
});
