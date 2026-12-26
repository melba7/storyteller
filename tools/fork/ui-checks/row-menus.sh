#!/usr/bin/env bash
# What a finger does to an episode's row, in pictures: the menu of its "…", the menu that opens on
# holding it, its two swipes, the short line that says what was done, and choosing several. It
# runs on an iPhone Duo simulator of its own ("Storyteller rows Duo") with the big made-up library.
#
#   LOOK_APP=PATH LOOK_OUT=FOLDER row-menus.sh [open] [keep]
#
# "open" does it on the open Duo in place of the closed one, "keep" leaves the simulator running.
# The pictures are in LOOK_OUT/pics.tar under names that sheet.py reads (row-hold--closed--dark).
# It judges nothing: a step that finds nothing to tap says so and the next one goes on.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-drive.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
WORDS=" $* "
AT=closed
case "$WORDS" in *" open "*) AT=open ;; esac

drive_phone "Storyteller rows Duo" && drive_build "${LOOK_OUT:?}" && drive_install "${LOOK_APP:?}" || exit 2
drive_library "$DRIVE_DIR/library" "${LOOK_PORT:-8490}" || exit 2
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
[ "$AT" = closed ] || "$HINGE" -d "$UDID" portrait > /dev/null
fold "$AT" || exit 2
drive_open 10 || exit 2

take() { picture "row-$1--$AT--dark"; }
page() {
  xcrun simctl openurl "$UDID" "storyteller://podcasts/(tabs)/$1" > /dev/null 2>&1
  sleep 5
}
# row N: where the "…" of the Nth row on the page is, in MORE_X and MORE_Y.
row() {
  local at
  at="$(where_is "^More for#$1")" || { echo "There is no row $1"; return 1; }
  MORE_X="${at%% *}"
  MORE_X="${MORE_X%%.*}"
  MORE_Y="${at##* }"
  MORE_Y="${MORE_Y%%.*}"
}
# A menu closes with a tap on the page's title, which does nothing else.
away() {
  tap 60 40
  sleep 1.5
}

page "(home)/latest"
names | head -n 30
take rest
row 1 && {
  tap "$MORE_X" "$MORE_Y"
  sleep 1.5
  take more
  away
}
row 1 && {
  press 90 $((MORE_Y - 60)) 1.2
  sleep 1.2
  take hold
  away
}
row 1 && {
  swipe 90 $((MORE_Y - 60)) 180 $((MORE_Y - 60)) 0.4
  sleep 1
  take right
  away
  swipe 280 $((MORE_Y - 60)) 190 $((MORE_Y - 60)) 0.4
  sleep 1
  take left
  away
}
row 1 && {
  swipe 60 $((MORE_Y - 60)) $((MORE_X - 20)) $((MORE_Y - 60)) 0.5
  sleep 0.6
  take line-next
  sleep 4
  swipe $((MORE_X - 20)) $((MORE_Y - 60)) 40 $((MORE_Y - 60)) 0.5
  sleep 0.6
  take line-played
  sleep 4
}
page "(home)/up-next"
take queue
press 150 260 1.2
sleep 1.2
take queue-hold
away
page "(library)/saved"
page "(home)/latest"
tap_on "^More" && {
  sleep 1.5
  tap_on "Select episodes"
  sleep 1.5
  tap 90 250
  sleep 0.5
  tap 90 430
  sleep 1
  take select
}
echo "--- the touches the app saw"
cut -c 1-90 "$DATA/tmp/duo-eyes/touches.log" 2> /dev/null
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
mkdir -p "$DRIVE_DIR/pics" && mv "$DRIVE_DIR"/row-*.jpg "$DRIVE_DIR/pics/" &&
  tar -cf "$DRIVE_DIR/pics.tar" -C "$DRIVE_DIR" pics
case "$WORDS" in *" keep "*) ;; *) xcrun simctl shutdown "$UDID" > /dev/null 2>&1 ;; esac
echo "$(ls "$DRIVE_DIR/pics" | wc -l) pictures"
