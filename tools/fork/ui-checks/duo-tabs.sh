#!/usr/bin/env bash
# Goes through the four tabs with a finger: a tab's first page has no Back button, Back and the
# swipe from the edge lead back one page at a time, a tap on the chosen tab leads to its first page
# and then to its top, a link opens a page that has a way back, and a page of Podcasts that is
# opened from the player while Books is shown is there. Then the same with a fold in between.
# A picture after every step.
#
#   duo-tabs.sh [closed] [open] [keep]    (the helper gives LOOK_APP, LOOK_OUT, LOOK_PORT)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-drive.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
WORDS=" $* "
has() { case "$WORDS" in *" $1 "*) return 0 ;; esac; return 1; }
has closed || has open || WORDS="$WORDS closed open "
FAILED=""
AT=""
step() {
  local name="$AT-$1"
  shift
  if "$@"; then echo "ok: $name"; else echo "FAILED: $name"; FAILED="$FAILED $name"; fi
  sleep 1.5
  picture "$name"
}
# is NAME WHAT: the page shows WHAT. is_not NAME WHAT: it does not.
is() {
  if where_is "$2" > /dev/null 2>&1; then echo "ok: $AT-$1"
  else echo "FAILED: $AT-$1, no $2"; FAILED="$FAILED $AT-$1"; fi
}
is_not() {
  if where_is "$2" > /dev/null 2>&1; then echo "FAILED: $AT-$1, $2 is there"; FAILED="$FAILED $AT-$1"
  else echo "ok: $AT-$1"; fi
}
# A page's title can have the tab's name.
tab() {
  local at
  at="$(names | awk -v name="\"$1\"" \
    '/_UITabButton/ && / reached / && index($0, name) { print $1, $2; exit }')"
  [ -n "$at" ] || { echo "There is no tab $1."; return 1; }
  tap $at
}
# The switch stands where it stood before the page was scrolled, to a point or two.
is_at() {
  local now
  now="$(where_is "$2" 2> /dev/null)"
  if echo "$now $3" | awk '{ exit !(NF == 4 && ($2 - $4) ^ 2 < 9) }'; then echo "ok: $AT-$1"
  else echo "FAILED: $AT-$1, $2 is at $now and not at $3"; FAILED="$FAILED $AT-$1"; fi
}
link() { xcrun simctl openurl "$UDID" "storyteller://$1"; }

walk() {
  drive_open 9 || return 1
  echo "The screen is: $(seen_screen)"
  step 01-new tab New
  is_not 01-first-page '^Back$'
  step 02-library tab Library
  is_not 02-first-page '^Back$'
  step 02b-books tap_on "section-switch-books"
  is_not 02b-are-books "^Latest Episodes"
  step 02c-podcasts tap_on "section-switch-podcasts"
  is 02c-are-podcasts "^Latest Episodes"
  step 03-shows tap_on "Shows"
  is 03-has-a-way-back '^Back$'
  step 04-show tap_on "The Copper Hour"
  step 05-swiped-back swipe_back
  is 05-is-shows "^The Copper Kitchen"
  step 06-back tap_on '^Back$'
  is_not 06-first-page '^Back$'
  step 07-shows tap_on "Shows"
  step 08-show tap_on "The Copper Hour"
  step 09-chosen-tab tab Library
  is_not 09-first-page '^Back$'
  local top
  top="$(where_is "section-switch-books" 2> /dev/null)"
  step 10-down swipe 160 420 160 200 0.4
  step 11-chosen-tab-again tab Library
  is_at 11-is-the-top "section-switch-books" "$top"
  step 12-home tab Home
  is_not 12-first-page '^Back$'
  step 13-search tab Search
  is_not 13-first-page '^Back$'
  step 14-link link "podcasts/(tabs)/(library)/saved"
  is 14-has-a-way-back '^Back$'
  step 15-link-back tap_on '^Back$'
  is_not 15-first-page '^Back$'
  # A page over the first page, then the other screen and back.
  step 16-new-again tab New
  step 17-latest tap_on "^Latest Episodes"
  is 17-has-a-way-back '^Back$'
  if [ "$AT" = closed ]; then fold open; else fold closed; fi
  step 18-latest-folded true
  is 18-has-a-way-back '^Back$'
  step 19-back-folded tap_on '^Back$'
  is_not 19-first-page '^Back$'
  if [ "$AT" = closed ]; then fold closed; else fold open; fi
  step 20-first-page-folded true
  is_not 20-first-page '^Back$'
  # From the player to a show while Books is shown.
  step 21-played tap_on "^Play "
  sleep 3
  step 22-books tap_on "section-switch-books"
  is_not 22-is-books "^Latest Episodes"
  step 23-player tap_on "podcasts-mini-player"
  step 24-player-show tap_on "The Copper Hour"
  names | grep -v RCT | head -n 40
  is 24-has-a-way-back '^Back$'
}

uptime
drive_phone "Storyteller tabs Duo" && drive_build "${LOOK_OUT:?}" && drive_install "${LOOK_APP:?}" || exit 2
drive_library "$DRIVE_DIR/library" "${LOOK_PORT:-8490}" || exit 2
# iOS asks before a link opens an app, unless the answer is already written down.
xcrun simctl spawn "$UDID" defaults write com.apple.launchservices.schemeapproval \
  "com.apple.CoreSimulator.CoreSimulatorBridge-->storyteller" -string "$APP_ID"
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
echo "The tabs lead where they say."
