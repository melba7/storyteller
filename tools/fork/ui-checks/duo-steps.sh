#!/usr/bin/env bash
# A walk through the app that is written in the order itself: every word is one step, with a picture
# after it. So a fault can be tried again without a new script.
#
#   duo-steps.sh WORD WORD ...    (the helper gives LOOK_APP, LOOK_OUT, LOOK_PORT)
#
#   fold=closed|half|open     turn=portrait|landscape-left|landscape-right    look=dark|light
#   tap=NAME   press=NAME     what is called so (duo-find.mjs); "_" is a space, "NAME.2" the second one
#   touch=NAME,SECONDS        a finger that rests on it for so long: 0.3 is a slow tap, 0.9 opens a menu
#   tab=NAME                  a tab of iOS's bar
#   at=X,Y     hold=X,Y       a touch, short or long, at a point of the screen as it is seen
#   swipe=X1,Y1,X2,Y2,SECONDS drag=X1,Y1,X2,Y2,SECONDS (the finger rests before it lets go)
#   carry=X1,Y1,X2,Y2,SECONDS,REST  a finger that holds a thing until it comes up and takes it along; the
#                             picture shows it while it rests there (give it 5 seconds)    let   it lets go
#   two=X,Y,X1,Y1,X2,Y2,SECONDS  a finger that rests at X,Y, as the hand that holds the phone, and after a
#                             second another one that swipes (one that ends where it began is a tap)
#   back                      the swipe from the left edge    down=N  up=N   scrolls N times
#   link=PATH                 one of the app's own links      type=WORDS     key=NAME
#   wait=SECONDS   start      starts the app afresh           names          lists what is on the page
#   away=SECONDS              another app comes to the front for so long, then this one as it was left
#   pages                     the pages that iOS holds, and what lies on top of each
#   touches                   the touches and gestures the app saw since the last time it was asked, and
#                             how its window followed the phone
#   crashes=HOURS             how often the app ended by itself in the last hours, and where
#   stands                    where the book that was read last stands in the app's own list
#   stands=NUMBER             ends the app, puts that book at this sentence of its chapter and starts
#                             the app afresh: so a book can be opened there many times
#   update=LABEL              puts another app of the helper over this one, as an update does, and starts it
#   busy=MS                   from here on the app is busy for so long after each finger that comes down,
#                             as on a phone that is just opening something (0 ends it)
#   slides=0.2   slides=1     from the next touch on the app's pages slide so much slower, so that a fold
#                             or a turn meets them; 1 is as fast as always
#   slow=on     slow=off      iOS's own slow motion, as in the Simulator's Debug menu: every movement, a
#                             slide too, takes ten times as long from now on, the app's own ones as well
#   slow=slide                the same, but only until the phone is opened, closed or turned: so that meets
#                             a page that slides, and what the app does after it goes as fast as always
#   net=N   net=off   net=on  sounds come with so many kilobytes a second (each has about 100), the
#                             made server gives no answer, or all is as before; with "library=look"
#   is=NAME   not=NAME        says ok or FAILED               quiet          no pictures from here on
#                             (put it before a tap that closes a menu: the names under a picture are
#                             asked of the app's window, and MenuTapGuard.swift takes that for the tap)
#   shot                      a picture, also after "quiet"
#   film=closed  film=open    films that screen until film=off, for what moves; the other one is dark
#   twice=NAME  double=X,Y    two quick taps on one place
#   do=tap,X,Y,wait,0.2,...   several of duo-touch's own steps over one connection
#   page=NAME                 a page of look-pages.mjs, with "library=look"
#   open=NAME                 the same without waiting for it, so that a fold can meet it on its way
#   meet=NAME,SECONDS         the same, and unfolds the phone so long after the page began to slide (the
#                             fold itself comes a second or more later on a busy Mac; best with "slow=slide")
#   rest=SECONDS              how long to wait before each picture from here on (1.5)
#   folds=SECONDS             how long to wait after each fold from here on (8)
#
# The words have only plain letters: ":" at the start of a NAME stands for "^", at its end for "$".
# The phone starts closed and upright, dark, with Bold Text and text one step larger. Its library is
# the big made-up one of podcasts, or with "library=look" as the first word the one of look.sh, which
# also has books, playlists and downloads. "keep" as the first word after it leaves the simulator on.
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
REST=1.5
KEEP=""
LIBRARY=own
[ "$1" != library=look ] || { LIBRARY=look && shift; }
[ "${1:-}" != keep ] || { KEEP=yes && shift; }

spaced() { echo "$1" | sed -e 's/_/ /g' -e 's/\.\([0-9][0-9]*\)$/#\1/' -e 's/^:/^/' -e 's/:$/$/'; }
parts() { echo "$1" | tr ',' ' '; }
touches() {
  local log="$DATA/tmp/duo-eyes/touches.log"
  tail -n "+$((SEEN + 1))" "$log" | cut -c 1-170
  SEEN="$(wc -l < "$log" | tr -d ' ')"
}
not_there() { ! where_is "$1" > /dev/null 2>&1; }
folded() {
  case "$1" in
    half) "$HINGE" -d "$UDID" half > /dev/null && sleep 6 && pose half ;;
    *) fold "$1" ;;
  esac
}

# The library of look.sh, with its server, and the ids of its pages in ids.json.
look_library() {
  local port
  port="$(node "$HERE/free-port.mjs" "$1")" || { echo "$port"; return 1; }
  SERVED="${TMPDIR:-/tmp}/look-served-$port"
  rm -f "$SERVED/net"
  node "$HERE/tour-server.mjs" "$SERVED" "$port" look > /dev/null 2>&1 &
  LIBRARY_SERVER=$!
  APP_ID="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$LOOK_APP/Info.plist")"
  node "$HERE/steps-library.mjs" fill "$UDID" "$port" "$DRIVE_DIR/ids.json"
}
page() {
  local link left
  node "$HERE/steps-library.mjs" way "$DRIVE_DIR/ids.json" "$1" > "$DRIVE_DIR/way.txt" || { cat "$DRIVE_DIR/way.txt"; return 1; }
  left="$(wc -l < "$DRIVE_DIR/way.txt")"
  while read -r link; do
    left=$((left - 1))
    xcrun simctl openurl "$UDID" "storyteller:///$link" < /dev/null
    [ "$left$2" = 0now ] || sleep 2.5
  done < "$DRIVE_DIR/way.txt"
}
# A page slides as long as the last line about the window says "moves".
slides_now() { grep "^  window " "$1" | tail -n 1 | grep -q " moves "; }
meet() {
  local log="$DATA/tmp/duo-eyes/touches.log" way="$DRIVE_DIR/meet.txt" link last from waited=0
  node "$HERE/steps-library.mjs" way "$DRIVE_DIR/ids.json" "${1%,*}" > "$way" || { cat "$way"; return 1; }
  last="$(tail -n 1 "$way")"
  while read -r link; do
    [ "$link" != "$last" ] || break
    xcrun simctl openurl "$UDID" "storyteller:///$link" < /dev/null && sleep 6
    while slides_now "$log" && [ "$waited" -lt 60 ]; do sleep 0.5 && waited=$((waited + 1)); done
  done < "$way"
  from="$(wc -l < "$log")"
  waited=0
  xcrun simctl openurl "$UDID" "storyteller:///$last" < /dev/null &
  until tail -n "+$((from + 1))" "$log" | grep -q " moves "; do
    sleep 0.05
    waited=$((waited + 1))
    [ "$waited" -lt 400 ] || { echo "No page began to slide."; return 1; }
  done
  sleep "${1#*,}"
  fold open
}
# The sentence, the parts of the chapter and of the book, and when it was written down. The list is
# read from a copy, because a second reader could keep the app out of its own file.
stands() {
  local copy="$DRIVE_DIR/stands" books="$DATA/Documents/SQLite/storyteller.db"
  local last="ORDER BY timestamp DESC LIMIT 1" at="json_extract(locator, '\$.locations.fragments[0]')"
  if [ "$1" != stands ]; then
    xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
    sqlite3 "$books" "UPDATE position SET locator = json_set(locator, '\$.locations.progression', 0.4,
      '\$.locations.fragments[0]', substr($at, 1, instr($at, '-s') + 1) || '$1')
      WHERE uuid = (SELECT uuid FROM position $last)" || return 1
    SEEN=0
    drive_open 9
    return
  fi
  rm -rf "$copy" && mkdir -p "$copy" && cp "$books"* "$copy/" || return 1
  echo "$(date +%H:%M:%S) stands at $(sqlite3 "$copy/storyteller.db" "SELECT $at,
    round(json_extract(locator, '\$.locations.progression'), 4),
    round(json_extract(locator, '\$.locations.totalProgression'), 4),
    strftime('%H:%M:%f', timestamp / 1000.0, 'unixepoch', 'localtime') FROM position $last")"
}
update() {
  local next
  next="$(dirname "$LOOK_APP")/../$1/$(basename "$LOOK_APP")"
  [ -d "$next" ] || { echo "The helper has no app called $1."; return 1; }
  xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
  xcrun simctl install "$UDID" "$next" || return 1
  SEEN=0
  drive_open 9
}
away() {
  xcrun simctl launch "$UDID" com.apple.Preferences > /dev/null || return 1
  sleep "$1"
  xcrun simctl launch "$UDID" "$APP_ID" > /dev/null
}
slow() {
  local name=com.apple.UIKit.SimulatorSlowMotionAnimationState state=1
  rm -f "$DATA/tmp/duo-eyes/slow-slide"
  [ "$1" != slide ] || touch "$DATA/tmp/duo-eyes/slow-slide"
  [ "$1" != off ] || state=0
  xcrun simctl spawn "$UDID" notifyutil -s "$name" "$state" && xcrun simctl spawn "$UDID" notifyutil -p "$name"
}
twice() {
  local at
  at="$(where_is "$1")" || return 1
  double_tap $at
}
CARRIES=""
carry() {
  finger carry "$@" > /dev/null &
  CARRIES=$!
  # The app is asked for its screen first, then the thing comes up and is taken along.
  sleep "$(echo "$5 + 2" | bc)"
}
FILM=""
film() {
  local size="{1398, 2034}" waited=0
  if [ "$1" = off ]; then
    [ -n "$FILM" ] || { echo "Nothing is filmed."; return 1; }
    kill -INT "$FILM"
    wait "$FILM"
    FILM=""
    return 0
  fi
  [ "$1" = closed ] || size="{2007, 2853}"
  xcrun simctl io "$UDID" recordVideo --display="$(screen_id "$UDID" "$size")" --codec h264 --force \
    "$DRIVE_DIR/$NUMBER.mov" 2> "$DRIVE_DIR/film.err" &
  FILM=$!
  while ! grep -q "Recording started" "$DRIVE_DIR/film.err" 2> /dev/null; do
    sleep 0.1
    waited=$((waited + 1))
    [ "$waited" -lt 80 ] || { cat "$DRIVE_DIR/film.err"; return 1; }
  done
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
    touch) wait_for "$(spaced "${value%,*}")" 15 && press_on "$(spaced "${value%,*}")" "${value##*,}" ;;
    tab) tab "$(spaced "$value")" ;;
    at) tap $(parts "$value") ;;
    hold) press $(parts "$value") ;;
    swipe) swipe $(parts "$value") ;;
    drag) finger drag $(parts "$value") > /dev/null ;;
    carry) carry $(parts "$value") ;;
    let) wait "$CARRIES" ;;
    two) finger two $(parts "$value") > /dev/null ;;
    back) swipe_back ;;
    down) scroll_down "$value" ;;
    up) scroll_up "$value" ;;
    link) xcrun simctl openurl "$UDID" "storyteller://$value" ;;
    type) type_text "$(spaced "$value")" ;;
    key) press_key "$value" ;;
    wait) sleep "$value" ;;
    start) SEEN=0 && drive_open 9 ;;
    away) away "$value" ;;
    update) update "$value" ;;
    names) names ;;
    pages) pages ;;
    touches) touches ;;
    crashes) node "$HERE/look-crash.mjs" "$value" ;;
    stands) stands "$value" ;;
    busy) echo "$value" > "$DATA/tmp/duo-eyes/busy" ;;
    slides) echo "$value" > "$DATA/tmp/duo-eyes/slides" ;;
    slow) slow "$value" ;;
    net) echo "${value#on}" > "$SERVED/net" ;;
    twice) wait_for "$(spaced "$value")" 15 && twice "$(spaced "$value")" ;;
    double) double_tap $(parts "$value") ;;
    do) finger $(parts "$value") > /dev/null ;;
    page) page "$value" "" ;;
    open) page "$value" now ;;
    meet) meet "$value" ;;
    rest) REST="$value" ;;
    folds) FOLD_REST="$value" ;;
    is) where_is "$(spaced "$value")" > /dev/null ;;
    not) not_there "$(spaced "$value")" ;;
    quiet) PICTURES="" ;;
    shot) ;;
    film) film "$value" ;;
    *) echo "There is no step called $word."; return 1 ;;
  esac
}

uptime
drive_phone "${LOOK_SIM:-Storyteller steps} by hand" && drive_build "${LOOK_OUT:?}" || exit 2
xcrun simctl spawn "$UDID" defaults write com.apple.Accessibility EnhancedTextLegibilityEnabled -bool YES
xcrun simctl ui "$UDID" content_size extra-large > /dev/null 2>&1
if [ "$LIBRARY" = look ]; then look_library "${LOOK_PORT:-8490}" || exit 2
else drive_install "${LOOK_APP:?}" && drive_library "$DRIVE_DIR/library" "${LOOK_PORT:-8490}" || exit 2; fi
# iOS asks before a link opens an app, unless the answer is already written down.
xcrun simctl spawn "$UDID" defaults write com.apple.launchservices.schemeapproval \
  "com.apple.CoreSimulator.CoreSimulatorBridge-->storyteller" -string "$APP_ID"
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
"$HINGE" -d "$UDID" portrait > /dev/null
fold closed || exit 2
drive_open 9 || exit 2
rm -f "$DATA/tmp/duo-eyes/"{busy,slides,slow-slide}
slow off > /dev/null
echo "The screen is: $(seen_screen)"
for STEP in "$@"; do
  COUNT=$((COUNT + 1))
  NUMBER="$(printf '%02d' "$COUNT")-$(echo "$STEP" | tr -c 'a-zA-Z0-9\n' '-' | cut -c 1-40)"
  if one "$STEP"; then echo "ok: $NUMBER $(date +%H:%M:%S)"; else echo "FAILED: $NUMBER"; FAILED="$FAILED $NUMBER"; fi
  case "$STEP" in is=* | not=* | names | pages | touches | crashes=* | stands | stands=* | busy=* | slides=* | slow=* | net=* | quiet | film=* | rest=* | folds=*) continue ;; esac
  [ -n "$PICTURES" ] || [ "$STEP" = shot ] || continue
  sleep "$REST"
  picture "$NUMBER"
  # What had which place, to read beside the picture.
  look 2> /dev/null && mv "$DRIVE_DIR/page.json" "$DRIVE_DIR/$NUMBER.json"
done
[ -z "$FILM" ] || film off
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
"$HINGE" -d "$UDID" closed > /dev/null
[ -n "$KEEP" ] || xcrun simctl shutdown "$UDID" > /dev/null 2>&1
(cd "$DRIVE_DIR" && mkdir -p pics && mv ./*.jpg ./*.mov ./[0-9][0-9]-*.json pics/ 2> /dev/null; tar -cf pics.tar pics)
uptime
[ -z "$FAILED" ] || { echo "Failed:$FAILED"; exit 1; }
echo "Every step did what it says."
