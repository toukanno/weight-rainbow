#!/bin/bash
# Launch the same build with the old and the new contentInset many times and log the insets. Arg: label
set -uo pipefail
label="$1"; out="$RUNNER_TEMP/out"; mkdir -p "$out"
xcodebuild -version
read -r device runtime < <(xcrun simctl list -j | python3 -c '
import json, sys
data = json.load(sys.stdin)
rs = [r for r in data["runtimes"] if r["isAvailable"] and r["identifier"].split(".")[-1].startswith("iOS-")]
rs.sort(key=lambda r: [int(x) for x in r["version"].split(".")], reverse=True)
found = [(d["identifier"], r["identifier"]) for r in rs for d in r["supportedDeviceTypes"] if d["name"].startswith("iPhone") and "Duo" not in d["name"]]
print(*found[0])')
echo "device $device / $runtime"
udid=$(xcrun simctl create Inset-Check "$device" "$runtime")
xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
set -e
xcodebuild -quiet -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "id=$udid" -derivedDataPath "$RUNNER_TEMP/dd" CODE_SIGNING_ALLOWED=NO build 2>&1 | grep -E "error|FAILED" || true
set +e
app="$RUNNER_TEMP/dd/Build/Products/Debug-iphonesimulator/App.app"
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist") || exit 1
shot() { xcrun simctl io "$udid" screenshot "$out/$1.png" >/dev/null 2>&1; sips -Z 900 -s format jpeg -s formatOptions 55 "$out/$1.png" --out "$out/$1.jpg" >/dev/null; base64 -i "$out/$1.jpg" | tr -d '\n' | fold -w 4000 | sed "s/^/SHOT $1 /"; echo; }
f() { echo "$(xcrun simctl get_app_container "$udid" "$bundle" data)/Documents/inset.log"; }
# Waits until the page is loaded and the last 12 lines (3 s) are the same, at most 40 s.
settle() { for _ in $(seq 40); do sleep 1; if python3 - "$(f)" <<'P'
import sys
try: l=[x.split(" ",1)[1] for x in open(sys.argv[1]).read().splitlines()]
except OSError: sys.exit(1)
l=l[-12:]
sys.exit(0 if len(l)==12 and len(set(l))==1 and "complete" in l[0] else 1)
P
then return; fi; done; echo "NOT SETTLED"; }
last() { echo "END $label $1 $(tail -1 "$(f)" | cut -d' ' -f2-)"; }
steps() { echo "--- steps $1"; awk '{t=$1; $1=""; if ($0!=p) {print t $0; p=$0}}' "$(f)" | head -40; }
stop() { xcrun simctl terminate "$udid" "$bundle" 2>/dev/null; rm -f "$(f)"; sleep 1; }
launch() { xcrun simctl launch "$udid" "$bundle" "$@" >/dev/null; }
away() { xcrun simctl launch "$udid" com.apple.Preferences >/dev/null; sleep 4; }
xcrun simctl spawn "$udid" defaults write com.apple.launchservices.schemeapproval "com.apple.CoreSimulator.CoreSimulatorBridge-->weightrainbow" "$bundle"
for v in before after; do
  cp "$RUNNER_TEMP/config-$v.json" "$app/capacitor.config.json"; grep contentInset "$app/capacitor.config.json"
  xcrun simctl uninstall "$udid" "$bundle" 2>/dev/null; xcrun simctl install "$udid" "$app"
  for i in 1 2 3 4 5 6 7 8 9 10; do
    launch; settle; last "$v plain$i"; [ $i -le 3 ] && steps "$v plain$i"; [ $i -le 4 ] && shot "$v-plain$i"
    if [ $i -le 3 ]; then away; launch; sleep 4; last "$v return$i"; [ $i = 1 ] && shot "$v-return$i"; fi
    stop
  done
  for i in 1 2 3 4 5; do
    away; xcrun simctl openurl "$udid" weightrainbow://entry; settle; last "$v link$i"; [ $i = 1 ] && { steps "$v link$i"; shot "$v-link$i"; }; stop
  done
  for i in 1 2 3; do launch -localLock YES -lockDelay 0; settle; last "$v lock$i"; stop; done
  for w in SCROLL END LAND; do
    export SIMCTL_CHILD_INSETCHECK_$w=1; launch; settle; sleep 6; settle; last "$v $w"; shot "$v-$w"; stop; unset SIMCTL_CHILD_INSETCHECK_$w
  done
done
