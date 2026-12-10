#!/usr/bin/env bash
# Takes screenshots of the app on the iPhone Duo simulator, closed (the outer screen) and open
# (the inner screen), page by page, so a run shows whether the app fills both screens and how
# each page lays out. Used by the "UI checks" workflow; it also runs on a Mac with Xcode 27.1 or
# newer and Maestro.
#
#   duo-look.sh --app PATH --results DIR [--feed URL] [--selectors ids|labels]
#
# simctl has no command for the fold, so duo-hinge.m (vendored, MIT) sends the hinge angle the
# way Xcode's Device Hub does. It exits 0 when it took the screenshots and 1 when the simulator
# or the app would not start. A step that fails later is written down and the tour goes on.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"

APP=""
RESULTS=""
FEED="https://feeds.npr.org/510289/podcast.xml"
SELECTORS="labels"
while [ $# -gt 0 ]; do
  case "$1" in
    --app) APP="$2"; shift 2 ;;
    --results) RESULTS="$2"; shift 2 ;;
    --feed) FEED="$2"; shift 2 ;;
    --selectors) SELECTORS="$2"; shift 2 ;;
    *) echo "Unknown option $1" >&2; exit 2 ;;
  esac
done
[ -n "$APP" ] && [ -f "$APP/Info.plist" ] || { echo "Say which built app to look at: --app PATH" >&2; exit 2; }
[ -n "$RESULTS" ] || { echo "Say where the screenshots go: --results DIR" >&2; exit 2; }
DIR="$RESULTS/duo"
mkdir -p "$DIR"
APP_ID="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$APP/Info.plist")"
if [ "$SELECTORS" != "ids" ] && grep -aq "podcasts-mini-player" "$APP/main.jsbundle" 2> /dev/null; then
  SELECTORS="ids"
fi

# The newest runtime is listed last, so the last iPhone Duo is the newest one.
UDID="$(xcrun simctl list devices available | grep "iPhone Duo (" | tail -n 1 | grep -oE '[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}')"
[ -n "$UDID" ] || { echo "This Mac has no iPhone Duo simulator (it needs Xcode 27.1 or newer)."; exit 1; }
echo "iPhone Duo simulator: $(xcrun simctl list devices available | grep "$UDID" | sed 's/^ *//')"

HINGE="$DIR/duo-hinge"
clang -fobjc-arc -framework Foundation -o "$HINGE" "$HERE/duo-hinge.m" || { echo "duo-hinge would not build."; exit 1; }
export DEVELOPER_DIR="${DEVELOPER_DIR:-$(xcode-select -p)}"

xcrun simctl boot "$UDID" > /dev/null 2>&1
xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1 || { echo "The iPhone Duo simulator would not start."; exit 1; }
xcrun simctl ui "$UDID" appearance dark > /dev/null 2>&1 || true
xcrun simctl install "$UDID" "$APP" || { echo "The simulator would not take the app."; exit 1; }
"$HINGE" -d "$UDID" closed || { echo "The simulator would not close."; exit 1; }
sleep 5

# The id of the screen with this pixel size, from simctl's list of the Duo's screens.
screen_id() {
  xcrun simctl io "$UDID" enumerate 2> /dev/null | awk -v size="$1" '
    /Screen ID:/ { id = $3 }
    /Pixel Size:/ { if (index($0, size) > 0 && id != "") { print id; exit } }'
}
OUTER="$(screen_id "{1398, 2034}")"
INNER="$(screen_id "{2007, 2853}")"
echo "Outer screen: ${OUTER:-not found}, inner screen: ${INNER:-not found}"
[ -n "$OUTER" ] && [ -n "$INNER" ] || { echo "Could not tell the Duo's two screens apart."; exit 1; }

FAILED=""
maestro_step() {
  local name="$1"; shift
  if ! maestro --device "$UDID" test -e APP_ID="$APP_ID" -e SELECTORS="$SELECTORS" \
    -e FEED_URL="$FEED" "$@" --test-output-dir "$DIR/maestro-$name" > "$DIR/maestro-$name.txt" 2>&1; then
    echo "Step $name did not finish (see maestro-$name.txt)."
    tail -n 15 "$DIR/maestro-$name.txt"
    FAILED="$FAILED $name"
  fi
}

# A screenshot closed, then open, then closed again, so the next step starts on the outer screen.
look() {
  xcrun simctl io "$UDID" screenshot --display="$OUTER" --mask=black "$DIR/$1-closed.png" > /dev/null 2>&1 &&
    echo "Took $1-closed.png"
  "$HINGE" -d "$UDID" flat > /dev/null
  sleep 10
  xcrun simctl io "$UDID" screenshot --display="$INNER" --mask=black "$DIR/$1-open.png" > /dev/null 2>&1 &&
    echo "Took $1-open.png"
  "$HINGE" -d "$UDID" closed > /dev/null
  sleep 10
}

maestro_step start "$HERE/flows/duo/start.yaml"
look 1-home-empty
maestro_step follow "$HERE/flows/duo/follow.yaml"
look 2-show
step=3
for tab in Home New Library Search; do
  maestro_step "tab-$tab" -e TAB="$tab" "$HERE/flows/duo/tab.yaml"
  look "$step-$(echo "$tab" | tr '[:upper:]' '[:lower:]')"
  step=$((step + 1))
done
maestro_step player "$HERE/flows/duo/player.yaml"
look "$step-player"
# The transcript is a page of its own over the whole display: upright, turned on its side, then
# upright again with the page still open (the safe areas must follow the turn back). Last, the
# page is closed, so the player shows once more.
step=$((step + 1))
maestro_step transcript "$HERE/flows/duo/transcript.yaml"
look "$step-transcript-portrait"
maestro_step transcript-landscape "$HERE/flows/duo/transcript-landscape.yaml"
look "$step-transcript-landscape"
maestro_step transcript-portrait-again "$HERE/flows/duo/transcript-portrait-again.yaml"
look "$step-transcript-portrait-again"
maestro_step transcript-close "$HERE/flows/duo/transcript-close.yaml"

# GitHub's artifact store is out of reach for some readers of the run, so each picture is also
# written to the log, small, between markers.
for png in "$DIR"/*.png; do
  [ -f "$png" ] || continue
  small="${png%.png}.small.jpg"
  sips -Z 1000 -s format jpeg -s formatOptions 55 "$png" --out "$small" > /dev/null 2>&1 || continue
  echo "=== IMAGE $(basename "$small") BEGIN"
  base64 -i "$small" | fold -w 1000
  echo "=== IMAGE END"
done
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1 || true
xcrun simctl shutdown "$UDID" > /dev/null 2>&1 || true
[ -z "$FAILED" ] || echo "Steps that did not finish:$FAILED"
exit 0
