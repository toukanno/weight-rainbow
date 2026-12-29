import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// The local SpeechRecognition plugin is not an npm package, so it never
// appears in the generated packageClassList. It must be registered by hand
// from the bridge view controller subclass; these checks pin that wiring.
describe("iOS local plugin registration", () => {
  it("storyboard uses the app's bridge subclass, not the stock controller", () => {
    const storyboard = read("ios/App/App/Base.lproj/Main.storyboard");
    expect(storyboard).toContain('customClass="MainViewController" customModule="App"');
    expect(storyboard).not.toContain('customClass="CAPBridgeViewController"');
  });

  it("registers the local plugins in capacitorDidLoad", () => {
    const vc = read("ios/App/App/MainViewController.swift");
    expect(vc).toContain("class MainViewController: CAPBridgeViewController");
    expect(vc).toContain("override open func capacitorDidLoad()");
    expect(vc).toContain("registerPluginInstance(SpeechRecognition())");
    expect(vc).toContain("registerPluginInstance(RainbowDevice())");
  });

  it("compiles MainViewController.swift in the App target", () => {
    const pbxproj = read("ios/App/App.xcodeproj/project.pbxproj");
    const sources = pbxproj
      .split("/* Begin PBXSourcesBuildPhase section */")[1]
      .split("/* End PBXSourcesBuildPhase section */")[0];
    expect(sources).toContain("MainViewController.swift in Sources");
    expect(pbxproj).toContain("path = MainViewController.swift");
  });
});
