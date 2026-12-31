#!/bin/bash
# Build for the simulator, launch, go to background and back, and report. Args: project dir, label
set -uo pipefail
label="$1"; out="$RUNNER_TEMP/out"; mkdir -p "$out"
xcodebuild -version; xcrun --sdk iphonesimulator --show-sdk-version
read -r device runtime < <(xcrun simctl list -j | python3 -c '
import json, sys
data = json.load(sys.stdin)
rs = [r for r in data["runtimes"] if r["isAvailable"] and r["identifier"].split(".")[-1].startswith("iOS-")]
rs.sort(key=lambda r: [int(x) for x in r["version"].split(".")], reverse=True)
found = [(d["identifier"], r["identifier"]) for r in rs for d in r["supportedDeviceTypes"] if d["name"].startswith("iPhone") and "Duo" not in d["name"]]
if not found:
    found = [(d["identifier"], r["identifier"]) for r in rs for d in r["supportedDeviceTypes"] if d["name"].startswith("iPhone")]
print(*found[0])')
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
running() { xcrun simctl spawn "$udid" launchctl list | grep -F "UIKitApplication:$bundle" >/dev/null; }
yn() { if "$@"; then echo yes; else echo no; fi; }
shot() { xcrun simctl io "$udid" screenshot "$out/$1.png" >/dev/null 2>&1; sips -Z 480 -s format jpeg -s formatOptions 40 "$out/$1.png" --out "$out/$1.jpg" >/dev/null; echo "SHOT $1 $(base64 -i "$out/$1.jpg" | tr -d '\n')"; }
launch() { xcrun simctl launch --terminate-running-process "$udid" "$bundle" "$@"; }
away() { xcrun simctl launch "$udid" com.apple.Preferences; sleep 5; }
f() { echo "$(xcrun simctl get_app_container "$udid" "$bundle" data)/Documents/scenecheck.log"; }
mark() { echo "--- log"; cut -c1-120 "$(f)" | awk '{t=$1; $1=""; if ($0!=p) {print t $0; p=$0}}' | tail -60; rm -f "$(f)"; }
now() { date '+%Y-%m-%d %H:%M:%S'; }
xcrun simctl install "$udid" "$app"
xcrun simctl spawn "$udid" defaults write com.apple.launchservices.schemeapproval "com.apple.CoreSimulator.CoreSimulatorBridge-->weightrainbow" "$bundle"
echo "=== A: launch, leave, return"; t=$(now); launch; sleep 20; a=$(yn running); shot A1; away; xcrun simctl launch "$udid" "$bundle"; sleep 5; b=$(yn running); shot A2; mark "$t"
echo "=== B: locked cold start"; t=$(now); launch -localLock YES -lockDelay 0; sleep 8; shot B1; mark "$t"
echo "=== C: unlock with Face ID, leave, return"; t=$(now)
xcrun simctl spawn "$udid" notifyutil -s com.apple.BiometricKit.enrollmentChanged 1; xcrun simctl spawn "$udid" notifyutil -p com.apple.BiometricKit.enrollmentChanged; sleep 3
SIMCTL_CHILD_SCENECHECK_UNLOCK=1 launch -localLock YES -lockDelay 0; sleep 12; shot C0
for i in 1 2 3 4 5 6 7 8; do xcrun simctl spawn "$udid" notifyutil -p com.apple.BiometricKit_Sim.pearl.match; sleep 2; done
sleep 2; shot C1; away; xcrun simctl launch "$udid" "$bundle"; sleep 5; shot C2; mark "$t"
echo "=== D: same with a 60 second delay, return within it"; t=$(now)
SIMCTL_CHILD_SCENECHECK_UNLOCK=1 launch -localLock YES -lockDelay 60; sleep 12
for i in 1 2 3 4 5 6 7 8; do xcrun simctl spawn "$udid" notifyutil -p com.apple.BiometricKit_Sim.pearl.match; sleep 2; done
shot D0; away; xcrun simctl launch "$udid" "$bundle"; sleep 5; shot D1
away; sleep 62; xcrun simctl launch "$udid" "$bundle"; sleep 5; shot D2; mark "$t"
echo "=== E: widget link while running"; t=$(now); launch; sleep 12; away; xcrun simctl openurl "$udid" weightrainbow://entry; sleep 8; shot E1; mark "$t"
echo "=== F: widget link from a cold start"; t=$(now); xcrun simctl terminate "$udid" "$bundle"; sleep 2; away; xcrun simctl openurl "$udid" weightrainbow://entry; sleep 15; shot F1; mark "$t"
ls ~/Library/Logs/DiagnosticReports | tail -5
echo "RESULT $label running_after_launch=$a running_after_return=$b"
echo "RESULT $label running_after_launch=$a running_after_return=$b" >> "$GITHUB_STEP_SUMMARY"
[ "$a$b" = yesyes ]
