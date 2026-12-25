#!/usr/bin/env bash
# From a commit to its pictures in one order: puts the commit's own JavaScript into a copy of the
# app the order names, and then starts another script of this folder with that copy.
#
#   LOOK_APP=PATH LOOK_OUT=FOLDER js-look.sh [with=look.sh] WORDS FOR THAT SCRIPT
#
# Only for the Mac helper of a round (it keeps the scripts of a commit in tools/COMMIT and a copy of
# the project in code). Each lane has a copy of the project of its own, so several commits can be
# made ready at the same time, also while a whole build runs. What changed in Swift is not in the
# app: that needs a build order first. The Mac's bash is 3.2: plain variables only.
set -u
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
export EXPO_IMAGE_UTILS_NO_SHARP=1 SENTRY_DISABLE_AUTO_UPLOAD=true CI=1
SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
TOP="$(cd "$SCRIPTS/../../../../.." && pwd)"
COMMIT="$(basename "$(cd "$SCRIPTS/../../.." && pwd)")"
LANE="${LOOK_LANE:?Say which lane this is: LOOK_LANE=NUMBER}"
MINE="$TOP/js/lane-$LANE"

TOOL=look.sh
case "${1:-}" in with=*)
  TOOL="${1#with=}"
  shift
  ;;
esac
case "$TOOL" in *[!a-z.-]*) echo "Bad script: $TOOL"; exit 2 ;; esac
[ -x "$SCRIPTS/$TOOL" ] || { echo "There is no script $TOOL."; exit 2; }
[ -f "$LOOK_APP/Info.plist" ] || { echo "Say which app to start from: LOOK_APP=PATH"; exit 2; }

# The lane's copy of the project. The packages share their space on disk with the first ones.
make_copy() {
  [ -f "$MINE/ready" ] && return 0
  rm -rf "$MINE"
  mkdir -p "$TOP/js"
  git clone -q --shared --no-checkout "$TOP/code" "$MINE" || return 1
  local folder
  for folder in node_modules applications/mobile/node_modules; do
    mkdir -p "$MINE/$(dirname "$folder")"
    cp -cR "$TOP/code/$folder" "$MINE/$folder" || return 1
  done
  touch "$MINE/ready"
}

# What Metro keeps from one time to the next. Each lane has its own: Metro keeps the reader's
# footnote with the lane's folder in its address, and in another lane that address leads nowhere.
# It starts with what the lanes shared, without those addresses.
CACHE="$TOP/js/cache-$LANE"
own_cache() {
  [ -d "$CACHE" ] && return 0
  rm -rf "$CACHE.new"
  mkdir -p "$CACHE.new" || return 1
  if [ -d "$TOP/tmp/metro-cache" ]; then
    cp -cR "$TOP/tmp/metro-cache" "$CACHE.new/metro-cache"
    grep -rlE 'lane-[0-9]+/applications' "$CACHE.new/metro-cache" | tr '\n' '\0' | xargs -0 rm -f
  fi
  mv "$CACHE.new" "$CACHE"
}

# The app that has this commit's JavaScript, named after both. It is made only once.
FROM="$(basename "$(dirname "$LOOK_APP")")"
APP="$TOP/apps/js-$FROM-$(echo "$COMMIT" | cut -c1-10)"
make_app() {
  local new="$APP.new-$LANE"
  rm -rf "$new"
  mkdir -p "$new" && cp -cR "$LOOK_APP" "$new/Storyteller.app" || return 1
  cd "$MINE" && git checkout -q -f --detach "$COMMIT" || return 1
  git log -1 --oneline
  cd applications/mobile || return 1
  TMPDIR="$CACHE/" node node_modules/expo/bin/cli export:embed --platform ios --dev false --minify false \
    --bytecode --max-workers 4 --entry-file index.ts \
    --bundle-output "$new/Storyteller.app/main.jsbundle" --assets-dest "$new/Storyteller.app" \
    > "$LOOK_OUT/javascript.log" 2>&1 || {
    grep -v '^$' "$LOOK_OUT/javascript.log" | tail -n 40
    return 1
  }
  echo "$COMMIT" > "$new/commit.txt"
  [ -d "$APP" ] && rm -rf "$new" || mv "$new" "$APP"
}

BEGAN=$SECONDS
if [ ! -d "$APP" ]; then
  make_copy || { echo "Could not make this lane's copy of the project."; exit 1; }
  own_cache || { echo "Could not make this lane's cache."; exit 1; }
  echo "The copy of the project is there after $((SECONDS - BEGAN)) s."
  make_app || { echo "The JavaScript of $COMMIT could not be made."; exit 1; }
fi
echo "The app is there after $((SECONDS - BEGAN)) s."
export LOOK_APP="$APP/Storyteller.app"
exec "$SCRIPTS/$TOOL" "$@"
