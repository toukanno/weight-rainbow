#!/bin/bash
# Compare contentInset settings of the same simulator build.
set -uo pipefail
app="$1"; limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")
read -r type runtime < <(xcrun simctl list -j | python3 -c '
import json, sys
d = json.load(sys.stdin)
r = max((r for r in d["runtimes"] if r["isAvailable"] and ".iOS-" in r["identifier"]), key=lambda r: [int(x) for x in r["version"].split(".")])
t = sorted((x for x in r["supportedDeviceTypes"] if x["name"].startswith("iPhone") and x["name"].endswith("Pro")), key=lambda x: int("".join(c for c in x["name"] if c.isdigit())))[-1]
print(t["identifier"], r["identifier"])')
echo "$type $runtime"; swiftc -O ci/text.swift -o "$RUNNER_TEMP/text"
udid=$(xcrun simctl create check "$type" "$runtime"); limit 60 xcrun simctl boot "$udid"; limit 300 xcrun simctl bootstatus "$udid" -b | tail -1
for inset in automatic never; do
  copy="$RUNNER_TEMP/$inset/App.app"; mkdir -p "$(dirname "$copy")"; cp -R "$app" "$copy"
  python3 - "$copy/capacitor.config.json" "$inset" <<'PY'
import json, sys
c = json.load(open(sys.argv[1])); c["ios"]["contentInset"] = sys.argv[2]; json.dump(c, open(sys.argv[1], "w"))
PY
  codesign -f -s - "$copy" >/dev/null 2>&1
  xcrun simctl uninstall "$udid" "$bundle" 2>/dev/null; limit 120 xcrun simctl install "$udid" "$copy"
  log="$RUNNER_TEMP/$inset.log"; xcrun simctl launch --console-pty "$udid" "$bundle" > "$log" 2>&1 < /dev/null & lp=$!
  for i in $(seq 120); do grep -aq "DRIVER READY" "$log" && break; sleep 1; done; sleep 2
  limit 30 xcrun simctl io "$udid" screenshot "$RUNNER_TEMP/$inset.png" >/dev/null 2>&1
  echo "=== $inset"; grep -aE "DRIVER|\[error\]" "$log" | cut -c1-400; "$RUNNER_TEMP/text" "$RUNNER_TEMP/$inset.png" 3 | head -40
  xcrun simctl terminate "$udid" "$bundle"; kill $lp 2>/dev/null
done
grep -aq "DRIVER READY" "$RUNNER_TEMP/never.log"
