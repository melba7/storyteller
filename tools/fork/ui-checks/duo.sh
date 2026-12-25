#!/usr/bin/env bash
# What duo-look.sh and tour.sh share about the iPhone Duo simulator. They read this file with
# `source`, with HERE set to this folder.
#
# simctl has no command for the fold, so duo-hinge.m (vendored, MIT) sends the hinge angle the
# way Xcode's Device Hub does.

# build_hinge DIR: makes the fold tool in DIR and puts its path in HINGE.
build_hinge() {
  HINGE="$1/duo-hinge"
  clang -fobjc-arc -framework Foundation -o "$HINGE" "$HERE/duo-hinge.m" || { echo "duo-hinge would not build."; return 1; }
  export DEVELOPER_DIR="${DEVELOPER_DIR:-$(xcode-select -p)}"
}

# screen_id UDID SIZE: the id of the screen with this pixel size, from simctl's list of the
# Duo's screens. The outer one is "{1398, 2034}" and the inner one "{2007, 2853}".
screen_id() {
  xcrun simctl io "$1" enumerate 2> /dev/null | awk -v size="$2" '
    /Screen ID:/ { id = $3 }
    /Pixel Size:/ { if (index($0, size) > 0 && id != "") { print id; exit } }'
}

# fold closed|open: folds or unfolds the simulator $UDID, waits until the app has laid itself out
# again (FOLD_REST seconds, 8 on a busy Mac), and puts the id of the screen that is on now in SCREEN.
fold() {
  local angle=closed size="{1398, 2034}"
  [ "$1" = closed ] || { angle=flat; size="{2007, 2853}"; }
  "$HINGE" -d "$UDID" "$angle" > /dev/null || return 1
  sleep "${FOLD_REST:-8}"
  SCREEN="$(screen_id "$UDID" "$size")"
  [ -n "$SCREEN" ]
}

# turn_phone portrait|landscape-left|landscape-right: turns the simulator $UDID and waits until the
# app has laid itself out again. Maestro's setOrientation does nothing on a Duo, because XCTest
# cannot turn one (https://developer.apple.com/forums/thread/854490).
turn_phone() {
  "$HINGE" -d "$UDID" "$1" > /dev/null || return 1
  sleep 5
}
