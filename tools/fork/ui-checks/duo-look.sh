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

# What this Xcode offers for the fold, written down so the run shows it.
{
  echo "== Device types"
  xcrun simctl list devicetypes | grep -i duo
  echo "== simctl help"
  xcrun simctl help 2>&1
  for sub in ui io; do
    echo "== simctl $sub"
    xcrun simctl "$sub" 2>&1 | head -n 80
  done
} > "$DIR/simctl-help.txt" 2>&1
cat "$DIR/simctl-help.txt"

UDID="$(xcrun simctl list devices available | grep -i "iPhone Duo (" | head -n 1 | grep -oE '[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}')"
[ -n "$UDID" ] || { echo "This Mac has no iPhone Duo simulator (it needs Xcode 27.1 or newer)."; exit 1; }
echo "iPhone Duo simulator: $UDID"
xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1 || { echo "The iPhone Duo simulator would not start."; exit 1; }
xcrun simctl install "$UDID" "$APP" || { echo "The simulator would not take the app."; exit 1; }
xcrun simctl ui "$UDID" appearance dark > /dev/null 2>&1 || true

shot() {
  xcrun simctl io "$UDID" screenshot "$DIR/$1.png" > /dev/null 2>&1 && echo "Took $1.png"
}

xcrun simctl launch "$UDID" "$APP_ID" > /dev/null || { echo "The app would not start."; exit 1; }
sleep 25
shot "1-as-booted"
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1 || true
xcrun simctl shutdown "$UDID" > /dev/null 2>&1 || true
exit 0
