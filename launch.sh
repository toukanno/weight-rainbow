#!/bin/bash
# Build for the simulator, launch, go to background and back, and report. Args: project dir, label
set -uo pipefail
label="$1"; out="$RUNNER_TEMP/out"; mkdir -p "$out"
xcodebuild -version; xcrun --sdk iphonesimulator --show-sdk-version
read -r device runtime < <(xcrun simctl list -j | python3 -c '
import json, sys
data = json.load(sys.stdin)
rs = [r for r in data["runtimes"] if r["isAvailable"] and r["identifier"].split(".")[-1].startswith("iOS-")]
r = max(rs, key=lambda r: [int(x) for x in r["version"].split(".")])
ph = [d for d in r["supportedDeviceTypes"] if d["name"].startswith("iPhone")]
print(sorted(ph, key=lambda d: d["name"])[-1]["identifier"], r["identifier"])')
echo "device $device / $runtime"
udid=$(xcrun simctl create Launch-Check "$device" "$runtime")
xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
set -e
xcodebuild -quiet -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "id=$udid" -derivedDataPath "$RUNNER_TEMP/dd" CODE_SIGNING_ALLOWED=NO build
set +e
app="$RUNNER_TEMP/dd/Build/Products/Debug-iphonesimulator/App.app"
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")
/usr/libexec/PlistBuddy -c 'Print :DTSDKName' "$app/Info.plist"
/usr/libexec/PlistBuddy -c 'Print :UIApplicationSceneManifest' "$app/Info.plist"
running() { xcrun simctl spawn "$udid" launchctl list | grep -F "UIKitApplication:$bundle"; }
xcrun simctl install "$udid" "$app"
xcrun simctl launch "$udid" "$bundle"; sleep 20
if running; then a=yes; else a=no; fi
xcrun simctl io "$udid" screenshot "$out/$label-1-launch.png"
xcrun simctl launch "$udid" com.apple.Preferences; sleep 5
xcrun simctl launch "$udid" "$bundle"; sleep 5
if running; then b=yes; else b=no; fi
xcrun simctl io "$udid" screenshot "$out/$label-2-return.png"
xcrun simctl spawn "$udid" log show --last 3m --style compact --predicate 'process == "App"' > "$out/$label.log" 2>&1
grep -E 'SCENECHECK|⚡️|UIScene|scene life|Terminating|fault' "$out/$label.log" | head -60
echo "RESULT $label running_after_launch=$a running_after_return=$b"
echo "RESULT $label running_after_launch=$a running_after_return=$b" >> "$GITHUB_STEP_SUMMARY"
[ "$a$b" = yesyes ]
