#!/usr/bin/env bash
# Takes screenshots of the app on the iPhone Duo simulator, closed (the outer screen) and open
# (the inner screen), so a run shows whether the app fills both screens. Used by the "UI checks"
# workflow after the Maestro flows; it can also run on a Mac with Xcode 27.1 or newer.
#
#   duo-look.sh --app PATH --results DIR
#
# It exits 0 when it took the screenshots and 1 when the simulator or the app would not start.
set -u

APP=""
RESULTS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --app) APP="$2"; shift 2 ;;
    --results) RESULTS="$2"; shift 2 ;;
    *) echo "Unknown option $1" >&2; exit 2 ;;
  esac
done
[ -n "$APP" ] && [ -f "$APP/Info.plist" ] || { echo "Say which built app to look at: --app PATH" >&2; exit 2; }
[ -n "$RESULTS" ] || { echo "Say where the screenshots go: --results DIR" >&2; exit 2; }
DIR="$RESULTS/duo"
mkdir -p "$DIR"
APP_ID="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$APP/Info.plist")"

# The simulator's devices and the Duo's two screens, written down so the run shows them.
{
  echo "== Devices"
  xcrun simctl list devices available
} > "$DIR/devices.txt" 2>&1
cat "$DIR/devices.txt"

UDID="$(xcrun simctl list devices available | grep -i "iPhone Duo (" | head -n 1 | grep -oE '[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}')"
[ -n "$UDID" ] || { echo "This Mac has no iPhone Duo simulator (it needs Xcode 27.1 or newer)."; exit 1; }
echo "iPhone Duo simulator: $UDID"
xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1 || { echo "The iPhone Duo simulator would not start."; exit 1; }
xcrun simctl install "$UDID" "$APP" || { echo "The simulator would not take the app."; exit 1; }
xcrun simctl ui "$UDID" appearance dark > /dev/null 2>&1 || true
echo "== Screens"
xcrun simctl io "$UDID" enumerate 2>&1 | tee "$DIR/screens.txt"

# Takes a screenshot of each screen the Duo has, named after the moment and the screen. A
# screen that is off gives no picture, which is how the closed and open states show.
shots() {
  local display
  for display in 1 2 3; do
    if xcrun simctl io "$UDID" screenshot --display="$display" --mask=black "$DIR/$1-screen$display.png" > "$DIR/$1-screen$display.log" 2>&1; then
      echo "Took $1-screen$display.png"
    else
      echo "No picture from screen $display: $(tail -n 1 "$DIR/$1-screen$display.log")"
      rm -f "$DIR/$1-screen$display.png"
    fi
  done
}

xcrun simctl launch "$UDID" "$APP_ID" > /dev/null || { echo "The app would not start."; exit 1; }
sleep 25
shots "1-booted"
# Closing and opening the Duo turns one screen off and the other on.
for display in 1 2; do
  echo "== Screen $display off"
  xcrun simctl io "$UDID" screenConfig --display="$display" power off 2>&1
  sleep 8
  shots "2-screen$display-off"
  xcrun simctl io "$UDID" screenConfig --display="$display" power on 2>&1
  sleep 8
done
shots "3-end"

# GitHub's artifact store is out of reach for some readers of the run, so each picture is also
# written to the log, small, between markers.
for png in "$DIR"/*.png; do
  [ -f "$png" ] || continue
  small="${png%.png}.small.jpg"
  sips -Z 1100 -s format jpeg -s formatOptions 60 "$png" --out "$small" > /dev/null 2>&1 || continue
  echo "=== IMAGE $(basename "$small") BEGIN"
  base64 -i "$small" | fold -w 1000
  echo "=== IMAGE END"
done
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1 || true
xcrun simctl shutdown "$UDID" > /dev/null 2>&1 || true
exit 0
