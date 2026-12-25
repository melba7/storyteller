#!/usr/bin/env bash
# Trials of duo-touch on the Mac, while it is being built. It writes down what the simulator says
# about its screens in every position, sends touches there and prints where the app saw them.
#
#   duo-lab.sh [facts] [keep]     (the helper gives LOOK_APP and LOOK_OUT)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
OUT="${LOOK_OUT:?}"
APP="${LOOK_APP:?}"
SIM="Storyteller touch Duo"
WORDS=" $* "
has() { case "$WORDS" in *" $1 "*) return 0 ;; esac; return 1; }

udid_of() {
  xcrun simctl list devices available | grep "^ *$1 (" |
    grep -oE '[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}' | head -n 1
}
UDID="$(udid_of "$SIM")"
if [ -z "$UDID" ]; then
  xcrun simctl create "$SIM" "iPhone Duo" > /dev/null || { echo "This Mac cannot make an iPhone Duo simulator."; exit 2; }
  UDID="$(udid_of "$SIM")"
fi
echo "Simulator: $(xcrun simctl list devices available | grep "$UDID" | sed 's/^ *//')"
uptime
xcrun simctl boot "$UDID" > /dev/null 2>&1
xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1 || { echo "The simulator would not start."; exit 2; }
xcrun simctl ui "$UDID" appearance dark > /dev/null 2>&1 || true
xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100 > /dev/null 2>&1 || true

build_hinge "$OUT" || exit 2
TOUCH="$OUT/duo-touch"
clang -fobjc-arc -framework Foundation -o "$TOUCH" "$HERE/duo-touch.m" || { echo "duo-touch would not build."; exit 2; }
EYES="$OUT/duo-eyes.dylib"
xcrun -sdk iphonesimulator clang -arch "$(uname -m)" -mios-simulator-version-min=17.0 -dynamiclib \
  -fobjc-arc -framework Foundation -framework UIKit -framework CoreGraphics "$HERE/duo-eyes.m" -o "$EYES" &&
  codesign -f -s - "$EYES" || { echo "duo-eyes would not build."; exit 2; }

APP_ID="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$APP/Info.plist")"
xcrun simctl install "$UDID" "$APP" || { echo "The simulator would not take the app."; exit 2; }

facts() {
  echo "=== FACTS $1"
  xcrun simctl io "$UDID" enumerate > "$OUT/enumerate-$1.txt" 2>&1
  grep -E "Screen ID|Screen Type|Device Name|UI Orientation|Pixel Size|Power" "$OUT/enumerate-$1.txt"
  xcrun devicectl device info displays --device "$UDID" --json-output "$OUT/displays-$1.json" > "$OUT/displays-$1.txt" 2>&1
  grep -i -E "name|active|orientation|rot|size|uniqueId|displayId" "$OUT/displays-$1.txt" | head -40
  echo "dtuhidd: $(pgrep -fl dtuhidd | cut -c 1-160 | tr '\n' ';')"
  echo "notice: $(xcrun simctl spawn "$UDID" notifyutil -g com.apple.coredevice.dtuhidd.active 2>&1)"
}

shot() {
  local which id
  for which in outer inner; do
    id="$OUTER"
    [ "$which" = outer ] || id="$INNER"
    xcrun simctl io "$UDID" screenshot --display="$id" --mask=black "$OUT/$1-$which.png" > /dev/null 2>&1 || continue
    sips -Z 1500 -s format jpeg -s formatOptions 60 "$OUT/$1-$which.png" --out "$OUT/$1-$which.jpg" > /dev/null 2>&1 &&
      rm -f "$OUT/$1-$which.png"
  done
}

launch() {
  SIMCTL_CHILD_DYLD_INSERT_LIBRARIES="$EYES" xcrun simctl launch --terminate-running-process "$UDID" "$APP_ID" > /dev/null
  sleep "${1:-7}"
  DATA="$(xcrun simctl get_app_container "$UDID" "$APP_ID" data)"
  LOG="$DATA/tmp/duo-eyes/touches.log"
}

look() {
  rm -f "$DATA/tmp/duo-eyes/tree.json"
  xcrun simctl spawn "$UDID" notifyutil -p duo.eyes.look
  local waited=0
  while [ ! -f "$DATA/tmp/duo-eyes/tree.json" ] && [ "$waited" -lt 50 ]; do
    sleep 0.1
    waited=$((waited + 1))
  done
  cp "$DATA/tmp/duo-eyes/tree.json" "$OUT/tree-$1.json" 2> /dev/null || { echo "The app wrote no page."; return 1; }
  node "$HERE/duo-find.mjs" "$OUT/tree-$1.json" --list | head -n "${2:-60}"
}

# trial NAME SCREEN TURNED WIDTH HEIGHT: five touches near the corners and in the middle.
trial() {
  local name="$1" w="$4" h="$5" before
  launch 7
  echo "=== TRIAL $name ($2 $3, $w x $h)"
  facts "$name"
  shot "$name-before"
  before="$(wc -l < "$LOG" | tr -d ' ')"
  "$TOUCH" -d "$UDID" --screen "$2" --turned "$3" \
    tap 60 150 wait 0.7 tap $((w - 60)) 150 wait 0.7 tap 60 $((h - 120)) wait 0.7 \
    tap $((w - 60)) $((h - 120)) wait 0.7 press $((w / 2)) $((h / 2)) 0.4 wait 0.5 2>&1
  sleep 1
  echo "--- what the app saw"
  tail -n +$((before + 1)) "$LOG"
  echo "--- what is on the screen now"
  look "$name" 45
  shot "$name-after"
}

"$HINGE" -d "$UDID" portrait > /dev/null
fold closed || { echo "The Duo would not fold."; exit 2; }
OUTER="$(screen_id "$UDID" "{1398, 2034}")"
INNER="$(screen_id "$UDID" "{2007, 2853}")"
echo "Outer screen: ${OUTER:-not found}, inner screen: ${INNER:-not found}"
if has facts; then
  echo "=== THE SIMULATOR'S SERVICES"
  xcrun simctl spawn "$UDID" launchctl print system 2> /dev/null | grep -i -E "coredevice|dtuhid" | head -n 60
  xcrun devicectl --version 2>&1 | head -n 3
  echo "Device Hub or Simulator open: $(pgrep -fl "DeviceHub|Simulator.app" | cut -c 1-120 | tr '\n' ';')"
fi

trial closed outer rot0 466 678
fold open
trial open inner rot90 951 669
turn_phone landscape-left
trial open-tall inner rot0 669 951
turn_phone landscape-right
trial open-tall-right inner rot180 669 951
turn_phone portrait
fold closed
turn_phone landscape-left
trial closed-side outer rot270 678 466
turn_phone landscape-right
trial closed-side-right outer rot90 678 466
turn_phone portrait
"$HINGE" -d "$UDID" half > /dev/null
sleep 8
trial half inner rot90 951 669

"$HINGE" -d "$UDID" closed > /dev/null
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1 || true
has keep || xcrun simctl shutdown "$UDID" > /dev/null 2>&1 || true
uptime
exit 0
