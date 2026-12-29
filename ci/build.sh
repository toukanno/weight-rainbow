#!/bin/bash
set -euo pipefail
root=$PWD; mkdir -p site
one() { # name ref patch
  git worktree add -q --detach "$RUNNER_TEMP/$1" "$2"; ln -s "$root/node_modules" "$RUNNER_TEMP/$1/node_modules"
  if [ "$3" = yes ]; then python3 "$root/ci/fix2.py" "$RUNNER_TEMP/$1/index.html"; fi
  (cd "$RUNNER_TEMP/$1" && node scripts/prepare-web.mjs)
  cp -RL "$RUNNER_TEMP/$1/web" "site/$1"; cp ci/driver.js "site/$1/driver.js"
  sed -i '' 's#</body>#<script src="./driver.js"></script></body>#' "site/$1/index.html"
}
one rel-before origin/release/1.0 no
one rel-after origin/release/1.0 yes
one main-before "$1^" no
one main-after "$1" no
npm run native:sync
xcodebuild -quiet -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath "$RUNNER_TEMP/sim" CODE_SIGNING_ALLOWED=NO build
