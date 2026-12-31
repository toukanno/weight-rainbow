#!/bin/bash
# Launches the same 1.0 build with the old and the new contentInset and logs the insets. Args: app label
set -uo pipefail
app="$1"; label="$2"; out="$RUNNER_TEMP/out"; mkdir -p "$out"; xcodebuild -version
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist") || exit 1
/usr/libexec/PlistBuddy -c 'Print :DTSDKName' "$app/Info.plist"
pick() { xcrun simctl list -j | python3 -c '
import json, sys
data = json.load(sys.stdin)
rs = [r for r in data["runtimes"] if r["isAvailable"] and r["identifier"].split(".")[-1].startswith("iOS-")]
rs.sort(key=lambda r: [int(x) for x in r["version"].split(".")], reverse=True)
found = [(d["identifier"], r["identifier"]) for r in rs for d in r["supportedDeviceTypes"] if d["name"].startswith(sys.argv[1]) and "Duo" not in d["name"]]
pro = [f for f in found if f[0].endswith("Pro-Max") and f[1] == found[0][1]]
print(*(pro or found)[0])' "$1"; }
boot() { read -r device runtime < <(pick "$1"); echo "device $device / $runtime"; udid=$(xcrun simctl create "Check-$1" "$device" "$runtime"); xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null; xcrun simctl status_bar "$udid" override --time 9:41 --batteryState charged --batteryLevel 100; }
shot() { sleep 1; xcrun simctl io "$udid" screenshot "$out/$1.png" >/dev/null 2>&1; sips -Z 1000 -s format jpeg -s formatOptions 60 "$out/$1.png" --out "$out/$1.jpg" >/dev/null; echo "SHOT $label-$1 $(base64 -i "$out/$1.jpg" | tr -d '\n')"; }
f() { echo "$(xcrun simctl get_app_container "$udid" "$bundle" data)/Documents/inset.log"; }
settle() { for _ in $(seq 40); do sleep 1; if python3 - "$(f)" <<'P'
import sys
try: l=[x.split(" ",1)[1] for x in open(sys.argv[1]).read().splitlines()]
except OSError: sys.exit(1)
l=l[-12:]
sys.exit(0 if len(l)==12 and len(set(l))==1 and "complete" in l[0] else 1)
P
then return; fi; done; echo "NOT SETTLED"; }
last() { echo "END $label $1 $(tail -1 "$(f)" | cut -d' ' -f2-)"; }
stop() { xcrun simctl terminate "$udid" "$bundle" 2>/dev/null; rm -f "$(f)"; sleep 1; }
launch() { xcrun simctl launch "$udid" "$bundle" >/dev/null; }
act() { export "SIMCTL_CHILD_INSETCHECK_$1=$2"; launch; settle; sleep 6; settle; last "$3"; shot "$3"; stop; unset "SIMCTL_CHILD_INSETCHECK_$1"; }
use() { cp "$RUNNER_TEMP/app-src.json" "$app/capacitor.config.json"; [ "$1" = after ] && sed -i '' 's/"automatic"/"never"/' "$app/capacitor.config.json"; grep contentInset "$app/capacitor.config.json"; codesign -f -s - "$app" >/dev/null 2>&1; xcrun simctl uninstall "$udid" "$bundle" 2>/dev/null; xcrun simctl install "$udid" "$app"; }
cp "$app/capacitor.config.json" "$RUNNER_TEMP/app-src.json"
boot iPhone
for v in before after; do
  use $v
  for i in 1 2 3 4 5 6 7 8; do
    launch; settle; last "$v-plain$i"; case $i in 1|2|3) shot "$v-plain$i";; esac
    if [ $i -le 2 ]; then xcrun simctl launch "$udid" com.apple.Preferences >/dev/null; sleep 4; launch; sleep 4; last "$v-return$i"; fi
    stop
  done
  for t in input calendar graph records settings; do act TAB $t "$v-$t"; done
  act END 1 "$v-end"; act LAND 1 "$v-land"; act KEY 1 "$v-key"
done
xcrun simctl shutdown "$udid"
boot iPad
for v in before after; do
  use $v
  for i in 1 2 3; do launch; settle; last "$v-ipad$i"; [ $i = 2 ] && shot "$v-ipad"; stop; done
  act TAB input "$v-ipad-input"
done
