import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Apps built with the iOS 27 SDK do not launch without the UIScene life cycle,
// and CI has no Xcode build, so these checks pin the wiring.
describe("iOS scene life cycle", () => {
  it("names SceneDelegate and the storyboard in the scene manifest", () => {
    const plist = read("ios/App/App/Info.plist");
    expect(plist).toContain("<key>UIApplicationSceneManifest</key>");
    expect(plist).toContain("<string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>");
    expect(plist).toMatch(/<key>UISceneStoryboardFile<\/key>\s*<string>Main<\/string>/);
  });

  it("compiles SceneDelegate.swift in the App target", () => {
    const sources = read("ios/App/App.xcodeproj/project.pbxproj")
      .split("/* Begin PBXSourcesBuildPhase section */")[1]
      .split("/* End PBXSourcesBuildPhase section */")[0];
    expect(sources).toContain("SceneDelegate.swift in Sources");
  });

  it("leaves the root view controller to the storyboard and sets the zoom from the scene's window", () => {
    const scene = read("ios/App/App/SceneDelegate.swift");
    expect(scene).not.toContain("rootViewController =");
    expect(scene).toContain("maximumZoomScale = 3.0");
    // UIKit no longer sets a window on the app delegate, so code there would do nothing.
    expect(read("ios/App/App/AppDelegate.swift")).not.toMatch(/\bvar window\b/);
  });

  // With scenes UIKit silently stops calling these on the app delegate: the build still passes,
  // but the screen lock, the privacy cover and the widget's link would stop working.
  it("drives the lock, the cover and the widget link from the scene", () => {
    const app = read("ios/App/App/AppDelegate.swift");
    const scene = read("ios/App/App/SceneDelegate.swift");
    expect(app).not.toMatch(/func application(WillResignActive|DidEnterBackground|WillEnterForeground|DidBecomeActive)\b/);
    expect(app).not.toMatch(/open url: URL|continue userActivity/);
    for (const [callback, target] of [
      ["sceneWillResignActive(_ scene: UIScene)", "sceneWillResignActive()"],
      ["sceneDidEnterBackground(_ scene: UIScene)", "sceneEnteredBackground()"],
      ["sceneDidBecomeActive(_ scene: UIScene)", "sceneBecameActive()"],
    ]) {
      expect(scene).toContain(`func ${callback} { app?.${target} }`);
      expect(app).toContain(`func ${target}`);
    }
    for (const name of ["sceneDidConnect", "sceneWillResignActive", "sceneEnteredBackground", "sceneBecameActive"]) {
      expect(app.split(`func ${name}(`)[1].split("\n    }\n")[0]).toContain("coverScreen()");
    }
    expect(scene).toContain("app?.sceneDidConnect(window)");
    // A scene for an external display must not replace the window that the lock covers.
    expect(app).toMatch(/guard connectingSceneSession\.role == \.windowApplication else/);
    // Every other link still goes to Capacitor.
    for (const call of ["willConnectTo: session, options: connectionOptions", "openURLContexts: others", "continue: userActivity"]) {
      expect(scene).toContain(`SceneDelegateProxy.shared.scene(scene, ${call})`);
    }
    // Cold start and an app that is already running get the link in different places.
    expect(scene).toContain("connectionOptions.urlContexts.contains");
    expect(scene.match(/app\?\.requestEntry\(\)/g)).toHaveLength(2);
  });

  it("links the same Capacitor version as npm installs", () => {
    const installed = JSON.parse(read("package-lock.json")).packages["node_modules/@capacitor/ios"].version;
    expect(read("ios/App/CapApp-SPM/Package.swift")).toContain(`capacitor-swift-pm.git", exact: "${installed}"`);
  });
});
