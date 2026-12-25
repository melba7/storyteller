#!/usr/bin/env bash
# Looks at the pages that one scrolls, types on and holds things on: Podcasts' New and Home from top
# to bottom, Search while something is typed, and what a held cover, card and result show. On the
# closed Duo and then on the open one, with a picture after every step.
#
#   duo-discover.sh [closed] [open] [new] [home] [search] [keep]    (all parts without a word)
#
# The helper gives LOOK_APP, LOOK_OUT and LOOK_PORT. Search asks Apple's directory, so the Mac has
# to be online for "All Episodes" and "Shows".
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-drive.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
WORDS=" $* "
has() { case "$WORDS" in *" $1 "*) return 0 ;; esac; return 1; }
has closed || has open || WORDS="$WORDS closed open "
has new || has home || has search || WORDS="$WORDS new home search "
FAILED=""
AT=""
step() {
  local name="$AT-$1"
  shift
  if "$@"; then echo "ok: $name"; else echo "FAILED: $name"; FAILED="$FAILED $name"; fi
  sleep 1.5
  picture "$name"
}
# Down the page to its screen number LAST, a picture for each screen of it: page_down NAME LAST [FIRST]
page_down() {
  local at="${3:-2}"
  while [ "$at" -le "$2" ]; do
    step "$1-$at" scroll_down 1
    at=$((at + 1))
  done
}
# Holds what is called NAME, and looks whether its menu has the entry WORD.
HELD=""
hold() {
  HELD=""
  press_on "$1" 1.2 && sleep 1 && [ "$(names | grep -c "$2")" -gt 0 ] && HELD=yes
}
# Only when a menu is up: without one the tap would open what lies under it. The strip between the
# clock and the tabs is free in every position. What was held opens its page when it is tapped.
close_menu() {
  local size w h
  size="$(seen_screen)"
  w="$(echo "$size" | cut -d ' ' -f 2)"
  h="$(echo "$size" | cut -d ' ' -f 3)"
  [ -n "$HELD" ] && tap $((w - 40)) $((h * 40 / 100)) && sleep 1
  HELD=""
}
# Down to what is called NAME, at most LAST screens.
down_to() {
  local at=0
  until where_is "$1" > /dev/null 2>&1; do
    at=$((at + 1))
    [ "$at" -le "$2" ] || return 1
    scroll_down 1
  done
}
# The words in the empty field are cut short on the open phone.
field() { tap_on "Shows, Episodes, and More" || tap_on "Search Podcasts"; }
# The first show found, whose row has the button "Follow NAME".
found_show() { names | sed -n 's/.*"Follow \([^"]*\)".*/\1/p' | head -n 1; }

walk() {
  drive_open 9 || return 1
  echo "The screen is: $(seen_screen)"
  if has new; then
    step new-1 true
    names | grep -v RCT | head -n 40
    step new-tile-held hold "^1. The" "Play Next"
    close_menu
    step new-2 scroll_down 1
    step new-charts down_to "^Top Shows" 20
    page_down new 3 3
    step new-show-held hold "^Number 1," Share
    close_menu
    page_down new 7 4
    scroll_up 12
  fi
  if has home; then
    step home-1 tap_on "^Home"
    step home-held hold ". New ·" "Play Next"
    close_menu
    page_down home 5
  fi
  if has search; then
    step search-1 tap_on "^Search"
    step search-field field
    type_text "harbor"
    sleep 4
    step search-typed true
    names | grep -v RCT | head -n 30
    step search-2 scroll_down 1
    page_down search 3 3
    scroll_up 4
    step search-held hold "^$(found_show)," Share
    close_menu
    step search-transcripts tap_on "^Transcripts"
  fi
}

uptime
drive_phone "Storyteller discover Duo" && drive_build "${LOOK_OUT:?}" && drive_install "${LOOK_APP:?}" || exit 2
drive_library "$DRIVE_DIR/library" "${LOOK_PORT:-8490}" || exit 2
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
"$HINGE" -d "$UDID" portrait > /dev/null
for AT in closed open; do
  has "$AT" || continue
  fold "$AT" || exit 2
  walk
done
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
"$HINGE" -d "$UDID" closed > /dev/null
has keep || xcrun simctl shutdown "$UDID" > /dev/null 2>&1
uptime
[ -z "$FAILED" ] || { echo "Failed:$FAILED"; exit 1; }
echo "Every step worked."
