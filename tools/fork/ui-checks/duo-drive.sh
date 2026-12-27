#!/usr/bin/env bash
# Hands and eyes for a script that drives the app on an iPhone Duo simulator, also while it is
# open, half folded or on its side, where Maestro cannot tap. Other scripts read this file with
# `source` (with HERE set to this folder, after duo.sh) and use its functions:
#
#   drive_phone NAME        finds or makes the Duo simulator NAME, starts it and sets UDID
#   drive_build DIR         builds duo-hinge, duo-touch and duo-eyes into DIR
#   drive_install APP       puts the built app on the simulator and sets APP_ID
#   drive_library DIR PORT  gives the app the big made-up podcast library (speed-library.mjs)
#   drive_open [SECONDS]    starts the app afresh with the eyes in it
#   tap X Y, double_tap X Y, press X Y [SECONDS], swipe X1 Y1 X2 Y2 [SECONDS]
#   scroll_down [TIMES], scroll_up [TIMES], swipe_back, type_text TEXT, press_key NAME
#   look                    reads the page again; where_is NAME prints the middle of what is called so
#   tap_on NAME, press_on NAME [SECONDS], wait_for NAME [SECONDS]
#   tab NAME                a tab of iOS's bar, as soon as the app has drawn it
#   picture NAME            a picture of the screen that is on, in DRIVE_DIR
# X and Y are points of the screen as it is seen. A NAME is an accessibility label, a testID or
# words on the screen, or a part of one; "^NAME" is the start of one, "NAME#2" the second called so.
#
# Run by itself it is a check (the helper's tool=duo-drive.sh): on the open Duo it scrolls New
# down, opens a show by a tap, presses long on an episode, opens and closes its menu and swipes
# back, with a picture after each step. The word "keep" leaves the simulator running.

drive_phone() {
  local name="$1"
  udid_of() {
    xcrun simctl list devices available | grep "^ *$1 (" |
      grep -oE '[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}' | head -n 1
  }
  UDID="$(udid_of "$name")"
  if [ -z "$UDID" ]; then
    xcrun simctl create "$name" "iPhone Duo" > /dev/null || { echo "This Mac cannot make an iPhone Duo simulator."; return 1; }
    UDID="$(udid_of "$name")"
  fi
  xcrun simctl boot "$UDID" > /dev/null 2>&1
  xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1 || { echo "The simulator would not start."; return 1; }
  xcrun simctl ui "$UDID" appearance dark > /dev/null 2>&1
  xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100 > /dev/null 2>&1
  return 0
}

drive_build() {
  DRIVE_DIR="$1"
  mkdir -p "$DRIVE_DIR"
  build_hinge "$DRIVE_DIR" || return 1
  TOUCH="$DRIVE_DIR/duo-touch"
  EYES="$DRIVE_DIR/duo-eyes.dylib"
  clang -fobjc-arc -framework Foundation -o "$TOUCH" "$HERE/duo-touch.m" || { echo "duo-touch would not build."; return 1; }
  xcrun -sdk iphonesimulator clang -arch "$(uname -m)" -mios-simulator-version-min=17.0 -dynamiclib \
    -fobjc-arc -framework Foundation -framework UIKit -framework CoreGraphics "$HERE/duo-eyes.m" -o "$EYES" &&
    codesign -f -s - "$EYES" 2> /dev/null || { echo "duo-eyes would not build."; return 1; }
}

drive_install() {
  APP_ID="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$1/Info.plist")"
  xcrun simctl uninstall "$UDID" "$APP_ID" > /dev/null 2>&1
  xcrun simctl install "$UDID" "$1" || { echo "The simulator would not take the app."; return 1; }
}

# The app makes its tables at its first start. Then they take the made-up shows, and a server on
# this Mac gives their pictures and sound. The server's id is in LIBRARY_SERVER, to end it.
drive_library() {
  local dir="$1" port db waited=0
  port="$(node "$HERE/free-port.mjs" "$2")" || { echo "$port"; return 1; }
  node "$HERE/speed-library.mjs" --out "$dir" --base "http://127.0.0.1:$port" || return 1
  afconvert -f m4af -d aac "$dir/tone.wav" "$dir/tone.m4a" && rm -f "$dir/tone.wav"
  node "$HERE/tour-server.mjs" "$dir" "$port" > "$dir/server.log" 2>&1 &
  LIBRARY_SERVER=$!
  xcrun simctl launch "$UDID" "$APP_ID" > /dev/null || return 1
  DATA="$(xcrun simctl get_app_container "$UDID" "$APP_ID" data)"
  db="$DATA/Documents/SQLite/podcasts.db"
  while [ "$(sqlite3 "file:$db?immutable=1" "PRAGMA user_version" 2> /dev/null)" != 16 ]; do
    sleep 1
    waited=$((waited + 1))
    # The podcasts' file is made when their pages are first asked for.
    [ "$waited" != 12 ] || xcrun simctl openurl "$UDID" "storyteller://podcasts/(tabs)/(home)" > /dev/null 2>&1
    [ "$waited" -lt 60 ] || { echo "The app made no podcast library in 60 seconds."; return 1; }
  done
  sleep 3
  xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
  sleep 1
  sqlite3 -bail "$db" < "$dir/podcasts.sql" || { echo "The shows could not be added."; return 1; }
  echo "The library has $(sqlite3 "$db" "SELECT count(*) FROM shows") shows and $(sqlite3 "$db" "SELECT count(*) FROM episodes") episodes."
}

# DRIVE_MARK=1 makes the eyes mark every touch in the corners of the screen, for a film.
drive_open() {
  SIMCTL_CHILD_DYLD_INSERT_LIBRARIES="$EYES" SIMCTL_CHILD_DUO_EYES_MARK="${DRIVE_MARK:-}" \
    xcrun simctl launch --terminate-running-process "$UDID" "$APP_ID" > /dev/null || return 1
  DATA="$(xcrun simctl get_app_container "$UDID" "$APP_ID" data)"
  sleep "${1:-8}"
}

# POSE is what duo.sh knows of the screen that is on, in two options of duo-touch.
# shellcheck disable=SC2086
finger() { "$TOUCH" -d "$UDID" $POSE "$@"; }
tap() { finger tap "$1" "$2" > /dev/null; }
double_tap() { finger double "$1" "$2" > /dev/null; }
press() { finger press "$1" "$2" "${3:-1.2}" > /dev/null; }
swipe() { finger swipe "$1" "$2" "$3" "$4" "${5:-0.3}" > /dev/null; }
type_text() { finger type "$1" > /dev/null; }
press_key() { finger key "$1" > /dev/null; }

# The screen that is on, as duo-touch says it: "inner 951 669 rot90 display 3".
seen_screen() { finger screen; }

scroll_by() {
  local size w h times="${2:-1}" i=0
  size="$(seen_screen)" || return 1
  w="$(echo "$size" | cut -d ' ' -f 2)"
  h="$(echo "$size" | cut -d ' ' -f 3)"
  while [ "$i" -lt "$times" ]; do
    if [ "$1" = down ]; then swipe $((w / 2 - 40)) $((h * 70 / 100)) $((w / 2 - 40)) $((h * 25 / 100)) 0.35
    else swipe $((w / 2 - 40)) $((h * 30 / 100)) $((w / 2 - 40)) $((h * 75 / 100)) 0.35; fi
    sleep 1.2
    i=$((i + 1))
  done
}
scroll_down() { scroll_by down "${1:-1}"; }
scroll_up() { scroll_by up "${1:-1}"; }

# Back, the way a thumb does it: from the left edge to the middle.
swipe_back() {
  local h
  h="$(seen_screen | cut -d ' ' -f 3)"
  swipe 6 $((h / 2)) 320 $((h / 2)) 0.3
}

# look: asks the eyes for the page and waits for it. It is then in $DRIVE_DIR/page.json.
look() {
  local page="$DATA/tmp/duo-eyes/tree.json" waited=0
  rm -f "$page"
  xcrun simctl spawn "$UDID" notifyutil -p duo.eyes.look
  while [ ! -f "$page" ] && [ "$waited" -lt 50 ]; do
    sleep 0.1
    waited=$((waited + 1))
  done
  cp "$page" "$DRIVE_DIR/page.json" 2> /dev/null || { echo "The app wrote no page." >&2; return 1; }
}
names() { look && node "$HERE/duo-find.mjs" "$DRIVE_DIR/page.json" --list; }
pages() { look && node "$HERE/duo-find.mjs" "$DRIVE_DIR/page.json" --pages; }
where_is() { look && node "$HERE/duo-find.mjs" "$DRIVE_DIR/page.json" "$1"; }
tap_on() {
  local at
  at="$(where_is "$1")" || return 1
  tap $at
}
press_on() {
  local at
  at="$(where_is "$1")" || return 1
  press $at "${2:-1.2}"
}
wait_for() {
  local waited=0
  while ! where_is "$1" > /dev/null 2>&1; do
    waited=$((waited + 1))
    [ "$waited" -lt "${2:-10}" ] || { echo "\"$1\" did not come in ${2:-10} seconds." >&2; return 1; }
    sleep 1
  done
}
# A page's title can have the tab's name, so only the bar's own buttons count. A busy Mac can take
# some seconds until they are there.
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

picture() {
  local id
  id="$(seen_screen | cut -d ' ' -f 6)"
  xcrun simctl io "$UDID" screenshot --display="${id:-1}" --mask=black "$DRIVE_DIR/$1.png" > /dev/null 2>&1 || return 1
  sips -Z 1500 -s format jpeg -s formatOptions 60 "$DRIVE_DIR/$1.png" --out "$DRIVE_DIR/$1.jpg" > /dev/null 2>&1 &&
    rm -f "$DRIVE_DIR/$1.png"
  echo "Took $1"
}

# --- The check, when this file is run and not read ------------------------------------------------
[ "${BASH_SOURCE[0]}" = "$0" ] || return 0
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
FAILED=""
step() {
  local name="$1"
  shift
  if "$@"; then echo "ok: $name"; else echo "FAILED: $name"; FAILED="$FAILED $name"; fi
  sleep 2
  picture "$name"
}
uptime
drive_phone "Storyteller touch Duo" && drive_build "${LOOK_OUT:?}" && drive_install "${LOOK_APP:?}" || exit 2
drive_library "$DRIVE_DIR/library" "${LOOK_PORT:-8490}" || exit 2
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
"$HINGE" -d "$UDID" portrait > /dev/null
fold open || exit 2
drive_open 10 || exit 2
echo "The screen is: $(seen_screen)"
step 01-new tap_on "New"
step 02-new-scrolled scroll_down 2
scroll_up 3
step 03-library tap_on "Library"
step 04-shows tap_on "Shows"
step 05-show tap_on "The Harbour Log"
scroll_down 1
# Today a long press on an episode starts choosing episodes, and its menu is the button "More".
step 06-episode-pressed press_on "^2. The" 1.2
where_is "Actions for the selected episodes" > /dev/null || { echo "FAILED: the long press did nothing"; FAILED="$FAILED press"; }
step 07-press-closed tap_on "Done"
step 08-episode-menu tap_on "^More for 2. The"
names | grep "_UIContextMenu" | head -n 12
MENU="$(names | grep -c "_UIContextMenu")"
[ "$MENU" -gt 0 ] || { echo "FAILED: no menu showed"; FAILED="$FAILED menu"; }
step 09-menu-closed tap 40 300
if [ "$(names | grep -c "_UIContextMenu")" -gt 0 ]; then echo "FAILED: the menu stayed"; FAILED="$FAILED menu-close"; fi
step 10-swiped-back swipe_back
if where_is "^2. The" > /dev/null 2>&1; then echo "FAILED: the swipe did not go back"; FAILED="$FAILED back"; fi
names | grep -v RCT | head -n 12
echo "--- the touches the app saw"
cat "$DATA/tmp/duo-eyes/touches.log" | cut -c 1-90
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
"$HINGE" -d "$UDID" closed > /dev/null
case " $* " in *" keep "*) ;; *) xcrun simctl shutdown "$UDID" > /dev/null 2>&1 ;; esac
uptime
[ -z "$FAILED" ] || { echo "Failed:$FAILED"; exit 1; }
echo "The drive check passed."
