#!/bin/bash
set -uo pipefail
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }
app=$(ls -d "$RUNNER_TEMP"/sim/Build/Products/Debug-iphonesimulator/App.app); xcodebuild -version
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")
read -r type runtime < <(xcrun simctl list -j | python3 -c '
import json, sys
d = json.load(sys.stdin)
r = max((r for r in d["runtimes"] if r["isAvailable"] and ".iOS-" in r["identifier"]), key=lambda r: [int(x) for x in r["version"].split(".")])
t = sorted((x for x in r["supportedDeviceTypes"] if x["name"].startswith("iPhone") and x["name"].endswith("Pro Max")), key=lambda x: int("".join(c for c in x["name"] if c.isdigit())))[-1]
print(t["identifier"], r["identifier"])')
echo "device $type $runtime"
udid=$(xcrun simctl create check "$type" "$runtime"); limit 60 xcrun simctl boot "$udid"; limit 300 xcrun simctl bootstatus "$udid" -b | tail -1
xcrun simctl status_bar "$udid" override --time 9:41 --batteryState charged --batteryLevel 100
for v in warm rel-before rel-after rel-never main-after; do
  copy="$RUNNER_TEMP/$v-app/App.app"; mkdir -p "$(dirname "$copy")"; cp -R "$app" "$copy"; rm -rf "$copy/public"; src=$v; case $v in warm) src=rel-before;; rel-never) src=rel-after;; esac; cp -R "site/$src" "$copy/public"
  [ $v = rel-never ] && perl -pi -e 's/"automatic"/"never"/' "$copy/capacitor.config.json"; grep contentInset "$copy/capacitor.config.json"
  codesign -f -s - "$copy" >/dev/null 2>&1
  xcrun simctl uninstall "$udid" "$bundle" 2>/dev/null; limit 120 xcrun simctl install "$udid" "$copy"
  pub=$(xcrun simctl get_app_container "$udid" "$bundle" app)/public
  log="$RUNNER_TEMP/$v.log"; : > "$log"; xcrun simctl launch --console-pty "$udid" "$bundle" > "$log" 2>&1 < /dev/null & lp=$!
  echo "=== $v"; seen=""
  n=""; for i in $(seq 900); do
    if [ $v = warm ]; then grep -aq "DRIVER SHOT" "$log" && sleep 5 && break; sleep 1; [ $i -gt 240 ] && break; continue; fi
    read -r n id < <(grep -aoE 'DRIVER SHOT [a-z0-9-]+ [0-9.]+' "$log" | tail -1 | awk '{print $3, $4}')
    if [ -n "$n" ] && [ "$n" != "$seen" ]; then
      seen=$n; sleep 5; limit 30 xcrun simctl io "$udid" screenshot "$RUNNER_TEMP/s.png" >/dev/null 2>&1
      sips -Z 1300 -s format jpeg -s formatOptions 60 "$RUNNER_TEMP/s.png" --out "$RUNNER_TEMP/s.jpg" >/dev/null
      echo "$id" > "$pub/ack.txt"; echo "SHOT $v-$n $(base64 -i "$RUNNER_TEMP/s.jpg" | tr -d '\n')"
    fi
    grep -aq "DRIVER DONE" "$log" && break; sleep .4
  done
  grep -aE "DRIVER" "$log" | cut -c1-500; xcrun simctl terminate "$udid" "$bundle"; kill $lp 2>/dev/null
done
grep -aq "DRIVER DONE" "$RUNNER_TEMP/main-after.log"
