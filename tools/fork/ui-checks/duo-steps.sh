#!/usr/bin/env bash
# A walk through the app that is written in the order itself: every word is one step, with a picture
# after it. So a fault can be tried again without a new script.
#
#   duo-steps.sh WORD WORD ...    (the helper gives LOOK_APP, LOOK_OUT, LOOK_PORT)
#
#   fold=closed|half|open     turn=portrait|landscape-left|landscape-right    look=dark|light
#   tap=NAME   press=NAME     what is called so (duo-find.mjs); "_" is a space, "NAME.2" the second one
#   tab=NAME                  a tab of iOS's bar
#   at=X,Y     hold=X,Y       a touch, short or long, at a point of the screen as it is seen
#   swipe=X1,Y1,X2,Y2,SECONDS drag=X1,Y1,X2,Y2,SECONDS (the finger rests before it lets go)
#   back                      the swipe from the left edge    down=N  up=N   scrolls N times
#   link=PATH                 one of the app's own links      type=WORDS     key=NAME
#   wait=SECONDS   start      starts the app afresh           names          lists what is on the page
#   touches                   the touches and gestures the app saw since the last time it was asked
#   is=NAME   not=NAME        says ok or FAILED               quiet          no pictures from here on
#
# The phone starts closed and upright, dark, with Bold Text and text one step larger.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-drive.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
[ $# -gt 0 ] || { echo "Say the steps, see the top of duo-steps.sh."; exit 2; }
FAILED=""
COUNT=0
PICTURES=yes
SEEN=0

spaced() { echo "$1" | sed -e 's/_/ /g' -e 's/\.\([0-9][0-9]*\)$/#\1/'; }
parts() { echo "$1" | tr ',' ' '; }
# A busy Mac can take some seconds until the app has drawn what a step is about.
tab() {
  local at="" waited=0
  while [ -z "$at" ]; do
    at="$(names | awk -v name="\"$1\"" \
      '/_UITabButton/ && / reached / && index($0, name) { print $1, $2; exit }')"
    waited=$((waited + 1))
    [ -n "$at" ] || [ "$waited" -lt 15 ] || { echo "There is no tab $1."; return 1; }
    [ -n "$at" ] || sleep 1
  done
  tap $at
}
touches() {
  local log="$DATA/tmp/duo-eyes/touches.log"
  tail -n "+$((SEEN + 1))" "$log" | cut -c 1-170
  SEEN="$(wc -l < "$log" | tr -d ' ')"
}
not_there() { ! where_is "$1" > /dev/null 2>&1; }
folded() {
  case "$1" in
    half) "$HINGE" -d "$UDID" half > /dev/null && sleep 6 ;;
    *) fold "$1" ;;
  esac
}

# One word: what it does. The values are parted at their commas on purpose.
# shellcheck disable=SC2046
one() {
  local word="${1%%=*}" value="${1#*=}"
  case "$word" in
    fold) folded "$value" ;;
    turn) turn_phone "$value" ;;
    look) xcrun simctl ui "$UDID" appearance "$value" > /dev/null ;;
    tap) wait_for "$(spaced "$value")" 15 && tap_on "$(spaced "$value")" ;;
    press) wait_for "$(spaced "$value")" 15 && press_on "$(spaced "$value")" ;;
    tab) tab "$(spaced "$value")" ;;
    at) tap $(parts "$value") ;;
    hold) press $(parts "$value") ;;
    swipe) swipe $(parts "$value") ;;
    drag) finger drag $(parts "$value") > /dev/null ;;
    back) swipe_back ;;
    down) scroll_down "$value" ;;
    up) scroll_up "$value" ;;
    link) xcrun simctl openurl "$UDID" "storyteller://$value" ;;
    type) type_text "$(spaced "$value")" ;;
    key) press_key "$value" ;;
    wait) sleep "$value" ;;
    start) SEEN=0 && drive_open 9 ;;
    names) names ;;
    touches) touches ;;
    is) where_is "$(spaced "$value")" > /dev/null ;;
    not) not_there "$(spaced "$value")" ;;
    quiet) PICTURES="" ;;
    *) echo "There is no step called $word."; return 1 ;;
  esac
}

uptime
drive_phone "${LOOK_SIM:-Storyteller steps} by hand" && drive_build "${LOOK_OUT:?}" && drive_install "${LOOK_APP:?}" || exit 2
xcrun simctl spawn "$UDID" defaults write com.apple.Accessibility EnhancedTextLegibilityEnabled -bool YES
xcrun simctl ui "$UDID" content_size extra-large > /dev/null 2>&1
drive_library "$DRIVE_DIR/library" "${LOOK_PORT:-8490}" || exit 2
# iOS asks before a link opens an app, unless the answer is already written down.
xcrun simctl spawn "$UDID" defaults write com.apple.launchservices.schemeapproval \
  "com.apple.CoreSimulator.CoreSimulatorBridge-->storyteller" -string "$APP_ID"
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
"$HINGE" -d "$UDID" portrait > /dev/null
fold closed || exit 2
drive_open 9 || exit 2
echo "The screen is: $(seen_screen)"
for STEP in "$@"; do
  COUNT=$((COUNT + 1))
  NUMBER="$(printf '%02d' "$COUNT")-$(echo "$STEP" | tr -c 'a-zA-Z0-9\n' '-' | cut -c 1-40)"
  if one "$STEP"; then echo "ok: $NUMBER"; else echo "FAILED: $NUMBER"; FAILED="$FAILED $NUMBER"; fi
  case "$STEP" in is=* | not=* | names | touches | quiet) continue ;; esac
  [ -n "$PICTURES" ] || continue
  sleep 1.5
  picture "$NUMBER"
done
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
"$HINGE" -d "$UDID" closed > /dev/null
xcrun simctl shutdown "$UDID" > /dev/null 2>&1
(cd "$DRIVE_DIR" && mkdir -p pics && mv ./*.jpg pics/ 2> /dev/null; tar -cf pics.tar pics)
uptime
[ -z "$FAILED" ] || { echo "Failed:$FAILED"; exit 1; }
echo "Every step did what it says."
