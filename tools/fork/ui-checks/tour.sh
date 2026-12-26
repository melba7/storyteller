#!/usr/bin/env bash
# Takes pictures of the app's screens on an ordinary iPhone simulator, with a small made-up
# library and two made-up podcasts, and opens and closes the menus on the way. A menu's button (or
# the book it was opened from) must still be there after the menu closes, which is the bug the
# tour was written for.
# Used by the "UI checks" workflow; it also runs on a Mac with Xcode and Maestro.
#
#   tour.sh --app PATH --results DIR [--flows "a b"] [--appearance light|dark]
#           [--text-size NAME] [--simulator NAME]
#
# With "duo-closed" in front of the flows the tour is taken on a closed iPhone Duo (Xcode 27.1 or
# newer). With "duo-open" the same, and then the phone is opened and the main pages are looked at
# there. With --simulator NAME that is "NAME Duo", which is made when it is not there.
# With "sideways" in front of the flows (after the Duo's word) the phone lies on its side. A Duo is
# laid down only after the flows, for the walk through the main pages.
# With "measured" in front of them (after those) the run also says which buttons are too small to
# hit or have no name for VoiceOver (page-measure.mjs).
# With "bold" in front of them (after all those) the phone has iOS's Bold Text on, which makes every
# word wider.
#
# Several tours can run side by side, each on a lane of its own (see tour-lane.sh): LOOK_APP and
# LOOK_OUT stand for --app and --results then, LOOK_SIM is the name of the lane's simulators
# ("NAME iPhone" and "NAME Duo", made when they are not there), and the tour's three small servers
# take LOOK_PORT and the two numbers after it.
#
# A text size is one of simctl's names, such as extra-large or accessibility-large. It exits 0
# when every flow passed, 1 when one failed and 2 when it could not start. The pictures are in
# DIR/tour-<appearance>, small ones in its folder "small", and on GitHub those are in the log too
# (its artifact store is out of reach for some readers of the run).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-walk.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

ALL_FLOWS="books-home books-home-taps books-shelf-menu books-page books-pages books-lists books-settings books-themes books-more books-reader books-reader-taps books-notes books-contents books-find books-recap books-broken books-player books-stats swipes-right books-menus-again podcasts-empty podcasts-follow podcasts-tabs podcasts-search podcasts-swipes podcasts-show podcasts-show-search podcasts-episode podcasts-ads podcasts-notice podcasts-player podcasts-speed podcasts-lists podcasts-profile podcasts-themes lock-screen home-widget widget-meets swipes-back settings-again text-fields on-its-side books-plain books-server"
IMPORTED="The Lamp at Gull Point"
APP="${LOOK_APP:-}"
RESULTS="${LOOK_OUT:-}"
PORT="${LOOK_PORT:-8479}"
FLOWS=""
APPEARANCE="light"
TEXT_SIZE=""
SIM_NAME="${LOOK_SIM:+$LOOK_SIM iPhone}"
SIM_KIND='^iPhone \d+ Pro$'
FOLD=""
TURNED="upright"
LYING=""
MEASURED=""
BOLD=0

stop() { echo "$1" >&2; exit 2; }

while [ $# -gt 0 ]; do
  case "$1" in
    --app) APP="$2"; shift 2 ;;
    --results) RESULTS="$2"; shift 2 ;;
    --flows) FLOWS="$2"; shift 2 ;;
    --appearance) APPEARANCE="$2"; shift 2 ;;
    --text-size) TEXT_SIZE="$2"; shift 2 ;;
    --simulator) SIM_NAME="$2"; shift 2 ;;
    *) stop "Unknown option $1" ;;
  esac
done
[ -n "$APP" ] && [ -f "$APP/Info.plist" ] || stop "Say which built app to look at: --app PATH"
[ -n "$RESULTS" ] || stop "Say where the pictures go: --results DIR"
case "$FLOWS " in
  "duo-closed "* | "duo-open "*)
    FOLD="${FLOWS%% *}"
    FLOWS="${FLOWS#"$FOLD"}"
    FLOWS="${FLOWS# }"
    SIM_KIND='^iPhone Duo$'
    [ -z "$SIM_NAME" ] || SIM_NAME="${SIM_NAME% iPhone} Duo"
    ;;
esac
case "$FLOWS " in
  "sideways "*)
    # Maestro cannot turn a Duo (see duo-walk.sh).
    if [ -n "$FOLD" ]; then LYING=1; else TURNED="sideways"; fi
    FLOWS="${FLOWS#sideways}"
    FLOWS="${FLOWS# }"
    ;;
esac
case "$FLOWS " in
  "measured "*)
    MEASURED=1
    FLOWS="${FLOWS#measured}"
    FLOWS="${FLOWS# }"
    ;;
esac
case "$FLOWS " in
  "bold "*)
    BOLD=1
    FLOWS="${FLOWS#bold}"
    FLOWS="${FLOWS# }"
    ;;
esac
[ -n "$FLOWS" ] || FLOWS="$ALL_FLOWS"
for name in $FLOWS; do
  [ "$FLOWS" = unstick ] || [ -f "$HERE/flows/tour/$name.yaml" ] || stop "There is no tour flow called $name."
done
DIR="$RESULTS/tour-$APPEARANCE"
mkdir -p "$DIR"
APP_ID="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$APP/Info.plist")"

there() { xcrun simctl list devices available | grep -q "^ *$SIM_NAME ("; }
if [ -n "$FOLD" ] && [ -n "$SIM_NAME" ] && ! there; then
  xcrun simctl create "$SIM_NAME" "iPhone Duo" || stop "This Mac cannot make an iPhone Duo simulator (it needs Xcode 27.1 or newer)."
elif [ -n "${LOOK_SIM:-}" ] && ! there; then
  NEWEST="$(xcrun simctl list devicetypes | sed -n 's/^\(iPhone [0-9]* Pro\) (.*/\1/p' | sort -t ' ' -k 2 -n | tail -n 1)"
  xcrun simctl create "$SIM_NAME" "$NEWEST" || stop "This Mac cannot make an iPhone simulator."
fi

# Only one of a lane's two phones runs at a time: six simulators are too many for one Mac.
if [ -n "${LOOK_SIM:-}" ]; then
  OTHER="$LOOK_SIM Duo"
  [ -z "$FOLD" ] || OTHER="$LOOK_SIM iPhone"
  xcrun simctl shutdown "$OTHER" > /dev/null 2>&1
fi

# The simulator called $SIM_NAME, or else the newest of its kind, with iOS 26 or newer.
UDID="$(xcrun simctl list devices available --json | node -e '
  const { devices } = JSON.parse(require("fs").readFileSync(0, "utf8"))
  const version = (id) => (/iOS-(\d+)-(\d+)/.exec(id) || [0, 0, 0]).slice(1).map(Number)
  const all = Object.entries(devices)
    .filter(([id]) => version(id)[0] >= 26)
    .sort(([a], [b]) => version(a)[0] - version(b)[0] || version(a)[1] - version(b)[1])
    .flatMap(([, list]) => list)
  const [want, kind] = process.argv.slice(1)
  const fits = all.filter(({ name }) => (want ? name === want : new RegExp(kind).test(name)))
  console.log(fits.length > 0 ? fits[fits.length - 1].udid : "")
' "$SIM_NAME" "$SIM_KIND")"
[ -n "$UDID" ] || stop "This Mac has no such iPhone simulator with iOS 26 or newer."
echo "Simulator: $(xcrun simctl list devices available | grep "$UDID" | sed 's/^ *//')"

# "unstick" is no flow: it ends a Maestro that a tour on this simulator still waits for, though it
# has stopped (see run_flow), and that tour goes on.
if [ "$FLOWS" = unstick ]; then
  for pid in $(pgrep -f "maestro.*$UDID"); do
    echo "Ending $(ps -o pid=,command= -p "$pid" | cut -c 1-120)"
    kill -9 "$pid"
  done
  exit 0
fi

# iOS draws its wallpapers again at every start and keeps the old ones, about 300 MB a tour. The
# simulator that --simulator names is the tour's own, so it starts over when it has grown.
HOLDS="$(du -sm "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data" 2> /dev/null | cut -f 1)"
if [ -n "$SIM_NAME" ] && [ "${HOLDS:-0}" -gt 8000 ]; then
  echo "The simulator holds $((HOLDS / 1000)) GB by now, so it starts over."
  xcrun simctl shutdown "$UDID" > /dev/null 2>&1
  xcrun simctl erase "$UDID" || echo "The simulator could not be emptied."
fi
start_phone() {
  xcrun simctl boot "$UDID" > /dev/null 2>&1
  xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1 || stop "The simulator would not start."
}
start_phone
# simctl has no word for Bold Text. This is where Settings keeps it, and iOS reads it at its start.
LETTERS="com.apple.Accessibility EnhancedTextLegibilityEnabled"
if [ "$(xcrun simctl spawn "$UDID" defaults read $LETTERS 2> /dev/null || echo 0)" != "$BOLD" ]; then
  xcrun simctl spawn "$UDID" defaults write $LETTERS -bool "$([ "$BOLD" = 1 ] && echo true || echo false)"
  xcrun simctl shutdown "$UDID" > /dev/null 2>&1
  start_phone
fi
xcrun simctl ui "$UDID" appearance "$APPEARANCE" > /dev/null 2>&1 || true
xcrun simctl ui "$UDID" content_size "${TEXT_SIZE:-large}" > /dev/null 2>&1 || true
xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100 > /dev/null 2>&1 || true
xcrun simctl uninstall "$UDID" "$APP_ID" > /dev/null 2>&1
xcrun simctl install "$UDID" "$APP" || stop "The simulator would not take the app."

# The Duo has two screens, and simctl wants to know which one to take a picture of. The flows run
# on the closed one, because Maestro cannot tap on the open one (see duo-walk.sh).
SCREEN=""
if [ -n "$FOLD" ]; then
  build_hinge "$DIR" || stop "The Duo cannot be folded."
  fold closed || stop "The Duo would not fold."
fi

shot() {
  xcrun simctl io "$UDID" screenshot ${SCREEN:+--display="$SCREEN"} --mask=black "$DIR/$1.png" > /dev/null 2>&1 &&
    echo "Took $1.png"
}

# --- The made-up library --------------------------------------------------------------------
MADE="$DIR/library"
node "$HERE/tour-books.mjs" --out "$MADE" || stop "The books could not be made."
for wav in "$MADE"/epub/OEBPS/audio/*.wav; do
  afconvert -f m4af -d aac "$wav" "${wav%.wav}.m4a" && rm -f "$wav"
done
EPUB="$MADE/lamp.epub"
pack() { (cd "$MADE/$1" && zip -q -X -0 "$2" mimetype && zip -q -X -r "$2" META-INF OEBPS); }
pack epub "$EPUB" || stop "The EPUB could not be packed."

# --- The made-up podcasts --------------------------------------------------------------------
# podcasts-follow follows them, so it has to run before the other podcasts- flows.
FEEDS="http://127.0.0.1:$PORT"
node "$HERE/tour-feeds.mjs" --out "$DIR/feeds" --base "$FEEDS" || stop "The podcasts could not be made."
afconvert -f m4af -d aac "$DIR/feeds/tone.wav" "$DIR/feeds/tone.m4a" && rm -f "$DIR/feeds/tone.wav"
node "$HERE/tour-server.mjs" "$DIR/feeds" "${FEEDS##*:}" > "$DIR/feeds.log" 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2> /dev/null' EXIT

# --- The made-up book server --------------------------------------------------------------------
# Only books-server signs in to it, at its first address, and sees it move to the second one.
node "$HERE/tour-book-server.mjs" $((PORT + 1)) $((PORT + 2)) > "$DIR/book-server.log" 2>&1 &
BOOK_SERVER=$!
trap 'kill "$SERVER" "$BOOK_SERVER" 2> /dev/null' EXIT

# What every thread of the app is doing. For an app that runs but does not answer any more, this
# says who waits for whom.
threads() {
  local pid
  pid="$(xcrun simctl spawn "$UDID" launchctl list 2> /dev/null | awk -v id="$APP_ID" 'index($3, id) { print $1; exit }')"
  case "$pid" in "" | *[!0-9]*) return ;; esac
  sample "$pid" 2 -mayDie -file "$DIR/$1-threads.txt" > /dev/null 2>&1 && echo "Wrote $1-threads.txt"
}

# Without its tables the app never got going. What it was doing says why.
no_start() {
  shot no-start
  threads no-start
  echo "=== THE APP'S PROCESS"
  xcrun simctl spawn "$UDID" launchctl list 2> /dev/null | grep "$APP_ID"
  echo "=== THE APP'S FILES"
  ls -la "$DATA/Documents" "$DATA/Documents/SQLite" 2>&1
  echo "=== THE APP'S LAST WORDS"
  xcrun simctl spawn "$UDID" log show --last 2m --style compact \
    --predicate 'process == "Storyteller" OR (process == "SpringBoard" AND eventMessage CONTAINS "'"$APP_ID"'")' \
    2> /dev/null | tail -n 150 | cut -c 1-400
  crashes
  stop "The app made no database in 90 seconds."
}

# The app's crash reports of the last three hours on this simulator, copied beside the pictures. A
# lane's simulator has had other runs in that time, so there only the ones of this tour count. The Mac
# takes a while to write one, so after a crash it is waited for.
reports() {
  find "$HOME/Library/Logs/DiagnosticReports" -name "Storyteller*" "$@" -exec grep -l "$UDID" {} + 2> /dev/null
}
crashes() {
  local tries=0 since=-mmin time=-180
  [ -z "${LOOK_SIM:-}" ] || { since=-newer; time="$MADE/seed.sql"; }
  echo "=== CRASHES"
  while [ -n "${ENDED:-}" ] && [ -z "$(reports -newer "$MADE/seed.sql")" ] && [ "$tries" -lt 30 ]; do
    tries=$((tries + 1))
    sleep 2
  done
  reports "$since" "$time" |
    while read -r report; do
      mkdir -p "$DIR/crashes" && cp "$report" "$DIR/crashes/" && echo "$(basename "$report")"
    done
}

# The app makes its tables at its first start. Then its data can take the made-up rows.
xcrun simctl launch "$UDID" "$APP_ID" > /dev/null || stop "The app did not start."
DATA="$(xcrun simctl get_app_container "$UDID" "$APP_ID" data)"
DB="$DATA/Documents/SQLite/storyteller.db"
# "immutable" reads without a lock. An ordinary read while the app makes its tables could lock it
# out of its own file, and then its first start failed ("database is locked").
ask() { sqlite3 "file:$DB?immutable=1" "$1" 2> /dev/null; }
waited=0
while [ "$(ask "SELECT count(*) FROM pragma_table_info('book') WHERE name = 'server_updated_at'")" != "1" ]; do
  sleep 1
  waited=$((waited + 1))
  [ "$waited" -lt 90 ] || no_start
done
sleep 3
allow_links
visit a00-no-books "/"
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
cp -R "$MADE/books" "$DATA/Documents/" || stop "The covers could not be copied."
sqlite3 -bail "$DB" < "$MADE/seed.sql" || stop "The books could not be added."
mkdir -p "$DATA/Library/Application Support/Podcasts"
cp "$MADE/book-stats.json" "$DATA/Library/Application Support/Podcasts/" ||
  stop "The time listened could not be copied."
echo "The library has $(ask "SELECT count(*) FROM book") books."

# Whether the app still runs. A flow whose last step ended the app would pass otherwise.
runs() { xcrun simctl spawn "$UDID" launchctl list 2> /dev/null | grep -q "$APP_ID"; }

# The phone turns dark, or light, by itself while the app is open, as at sunset. Everything on the
# page the flow ended on has to follow.
dusk() {
  local other=dark
  [ "$APPEARANCE" = light ] || other=light
  xcrun simctl ui "$UDID" appearance "$other" > /dev/null 2>&1 || return
  sleep 3
  shot "$1-turned-$other"
  xcrun simctl ui "$UDID" appearance "$APPEARANCE" > /dev/null 2>&1
  sleep 1
}

# A shared file, the way Files or Mail opens it: the app imports the book and shows its page.
share() {
  mkdir -p "$DATA/Documents/Inbox"
  cp "$1" "$DATA/Documents/Inbox/"
  xcrun simctl openurl "$UDID" "file://$DATA/Documents/Inbox/$(basename "$1")" ||
    echo "The simulator would not open $(basename "$1")."
}

xcrun simctl launch "$UDID" "$APP_ID" > /dev/null
sleep 8
shot a01-first-screen
share "$EPUB"
waited=0
while [ "$(ask "SELECT count(*) FROM book WHERE title = '$IMPORTED'")" != "1" ] && [ "$waited" -lt 60 ]; do
  sleep 1
  waited=$((waited + 1))
done
sleep 3
shot a02-after-import
FAILED=""
if [ "$(ask "SELECT count(*) FROM book WHERE title = '$IMPORTED'")" = "1" ]; then
  echo "The EPUB was imported after $waited seconds."
else
  echo "The EPUB was not imported."
  FAILED=" import"
fi

# An EPUB only by its name. The app must say so and go on.
echo "Not a book." > "$MADE/readme.txt"
(cd "$MADE" && zip -q -X not-a-book.epub readme.txt)
share "$MADE/not-a-book.epub"
sleep 8
shot a03-after-broken-import
if ! runs; then
  echo "The app ended on a broken EPUB."
  FAILED="$FAILED broken-import"
fi

# The library file is held by another program while the app starts. The app must say that it cannot
# open it, with the whole message and its button on the screen. The next start is fine again.
locked_library() {
  xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
  (
    echo "BEGIN EXCLUSIVE;"
    sleep 12
  ) | sqlite3 "$DB" &
  local holder=$!
  sleep 1
  xcrun simctl launch "$UDID" "$APP_ID" > /dev/null
  sleep 8
  shot z01-library-locked
  xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
  wait "$holder"
}

# --- The flows ------------------------------------------------------------------------------
export MAESTRO_CLI_NO_ANALYTICS=true MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
export MAESTRO_DISABLE_UPDATE_CHECK=true MAESTRO_DRIVER_STARTUP_TIMEOUT=120000
LAMP="$(ask "SELECT uuid FROM book WHERE title = '$IMPORTED'")"
if [ -n "$MEASURED" ]; then
  node "$HERE/page-measure.mjs" record "$DIR" "$APP_ID" > /dev/null 2>&1 &
  MEASURER=$!
  trap 'kill "$SERVER" "$BOOK_SERVER" "$MEASURER" 2> /dev/null' EXIT
fi

# Maestro can stop with an error of its own (the Mac slept in the middle of a tap) and still never
# end. Then its process is ended here.
run_flow() {
  maestro --device "$UDID" test -e APP_ID="$APP_ID" -e LAMP="$LAMP" -e FEED_ONE="$FEEDS/harbour.xml" \
    -e FEED_TWO="$FEEDS/long.xml" -e TURNED="$TURNED" -e TEXT="${TEXT_SIZE:-large}" \
    -e SERVER="http://localhost:$((PORT + 1))" -e MOVED="http://127.0.0.1:$((PORT + 2))" \
    --test-output-dir "$DIR/$1" \
    --debug-output "$DIR/$1-debug" "$HERE/flows/tour/$1.yaml" > "$DIR/$1.txt" 2>&1 &
  local maestro=$!
  while kill -0 "$maestro" 2> /dev/null; do
    sleep 2
    grep -q 'Exception in thread "main"' "$DIR/$1.txt" || continue
    sleep 10
    kill -9 "$maestro" 2> /dev/null
    break
  done
  wait "$maestro"
}

# The app from a fresh start with freeze.m in it, for the one flow that does not start it by itself.
provoke() {
  local library="$DIR/freeze.dylib" pid
  xcrun -sdk iphonesimulator clang -arch "$(uname -m)" -mios-simulator-version-min=17.0 -dynamiclib \
    -fobjc-arc -framework Foundation -framework UIKit "$HERE/freeze.m" -o "$library" &&
    codesign -f -s - "$library" || return 1
  xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
  pid="$(SIMCTL_CHILD_DYLD_INSERT_LIBRARIES="$library" xcrun simctl launch "$UDID" "$APP_ID")"
  sleep 3
  lsof -p "${pid##* }" 2> /dev/null | grep -q freeze.dylib && return 0
  echo "The app did not start with freeze.m in it."
  return 1
}

# The two books without a voice, for the one flow that reads them. The other flows' pictures of the
# library stay as they are.
voiceless() {
  local folder
  for folder in plain pictures; do
    pack "$folder" "$MADE/$folder.epub" || return 1
    share "$MADE/$folder.epub"
    sleep 8
  done
}

for name in $FLOWS; do
  ready=1
  case "$name" in
    settings-again) provoke || ready="" ;;
    books-plain) voiceless || ready="" ;;
  esac
  if [ -n "$ready" ] && run_flow "$name" && runs; then
    echo "PASSED  $name"
    dusk "$name"
  else
    echo "FAILED  $name"
    runs || { echo "The app is not running any more." && ENDED=1; }
    grep -v '^$' "$DIR/$name.txt" | tail -n 25
    shot "$name-end"
    threads "$name"
    FAILED="$FAILED $name"
  fi
  [ "$name" != books-broken ] || locked_library
  [ "$name" != podcasts-episode ] || node "$HERE/tour-ads.mjs" "$DATA/Library/Application Support/Podcasts"
  [ "$name" != lock-screen ] ||
    node "$HERE/lock-card.mjs" "$(find "$DIR/$name" -name device-simulator.log | head -n 1)" | tee "$DIR/$name-card.txt"
  # The simulator's log of one flow is 30 to 85 MB, packed a tenth of that.
  find "$DIR/$name" -name device-simulator.log -exec gzip -f {} +
done

if { [ "$FOLD" = duo-open ] || [ -n "$LYING" ]; } && ! walk_duo; then
  echo "The Duo would not unfold or turn."
  FAILED="$FAILED duo-walk"
fi
[ -z "$LYING" ] || turn_phone portrait

# --- What the run leaves behind ---------------------------------------------------------------
[ -z "$MEASURED" ] || { echo "=== MEASURED" && node "$HERE/page-measure.mjs" report "$DIR"; }
echo "=== THE COPIES OF THE PODCASTS' COVERS"
node "$HERE/cover-copies.mjs" "$DATA" "$FEEDS/harbour.png" "$FEEDS/long.png" || FAILED="$FAILED covers"
echo "=== THE LAST PLACES AND BOOKMARKS"
ask "SELECT 'place', locator FROM position ORDER BY timestamp DESC LIMIT 2"
ask "SELECT 'bookmark', locator FROM bookmark ORDER BY created_at DESC LIMIT 4"
echo "=== THE APP'S LOG"
tail -n 60 "$DATA"/Documents/storyteller-*.log 2> /dev/null
crashes
mkdir -p "$DIR/small"
find "$DIR" -name "*.png" -not -path "$MADE/*" -not -path "$DIR/feeds/*" | sort | while read -r png; do
  small="$DIR/small/$(basename "$png" .png).jpg"
  sips -Z 1300 -s format jpeg -s formatOptions 50 "$png" --out "$small" > /dev/null 2>&1 || continue
  [ -n "${CI:-}" ] || continue
  echo "=== IMAGE $APPEARANCE-$(basename "$small") BEGIN"
  base64 -i "$small" | fold -w 1000
  echo "=== IMAGE END"
done
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1 || true
xcrun simctl shutdown "$UDID" > /dev/null 2>&1 || true
[ -z "$FAILED" ] && exit 0
echo "Not everything passed:$FAILED"
exit 1
