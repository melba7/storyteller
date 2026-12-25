#!/usr/bin/env bash
# The start of the app, by turns: two or more builds are started one after the other, again and
# again, on one iPhone Duo simulator with the big made-up library, because the Mac's own load moves
# such numbers a lot.
#
#   start-turns.sh [with=LABEL[,LABEL...]] [turns=5] [films] [sample]
#
#   with=LABEL  the other builds, apps of the helper beside LOOK_APP
#   films       films each start and says when the first page was there and stood still
#   sample      one more start of each build, with what the app's threads did in its first seconds
#
# What the time goes to is said by a build that writes its own marks into its log, once, some
# seconds after the start: START {"marks":[["first-module",1766685600000],...]}, times of
# Date.now(). No build that is handed over has them: they are for a trial commit.
#
# The numbers are in LOOK_OUT/starts.txt.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-walk.sh"
source "$HERE/duo-drive.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
OUT="${LOOK_OUT:?}"
FILMS="$OUT/films"
TURNS=5
OTHER=""
FILM_IT=""
SAMPLE=""
for word in "$@"; do
  case "$word" in
    turns=[1-9] | turns=[1-9][0-9]) TURNS="${word#turns=}" ;;
    with=*) OTHER="$(echo "${word#with=}" | tr ',' ' ')" ;;
    films) FILM_IT=yes ;;
    sample) SAMPLE=yes ;;
    *) echo "There is no word $word."; exit 2 ;;
  esac
done
mkdir -p "$FILMS" "$OUT/samples"
APPS="$(cd "$(dirname "${LOOK_APP:?}")/.." && pwd)"
FIRST="$(basename "$(dirname "$LOOK_APP")")"
now() { perl -MTime::HiRes=time -e 'printf "%.0f\n", time * 1000'; }

film_start() {
  local waited=0
  : > "$FILMS/film.err"
  xcrun simctl io "$UDID" recordVideo --display="$FILM_SCREEN" --codec h264 --force "$FILMS/film.mov" 2> "$FILMS/film.err" &
  FILM=$!
  while ! grep -q "Recording started" "$FILMS/film.err" 2> /dev/null && [ "$waited" -lt 80 ]; do
    sleep 0.1
    waited=$((waited + 1))
  done
  sleep 0.5
}
film_stop() {
  kill -INT "$FILM" 2> /dev/null
  wait "$FILM" 2> /dev/null
  "$FRAMES" "$FILMS/film.mov" > "$FILMS/$1.txt" 2> "$FILMS/read.err" || echo "The film $1 could not be read."
}

# start_once LABEL TURN: installs the build over the one before (the library stays), starts it
# once so that iOS has seen it, ends it, and then starts it for the numbers.
start_once() {
  local label="$1" turn="$2" from marks waited=0 log pid
  xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
  if [ "$ON" != "$label" ]; then
    xcrun simctl install "$UDID" "$APPS/$label/Storyteller.app" || { echo "There is no app $label."; return 1; }
    ON="$label"
    xcrun simctl launch "$UDID" "$APP_ID" > /dev/null
    sleep 7
    xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
  fi
  sleep 2
  DATA="$(xcrun simctl get_app_container "$UDID" "$APP_ID" data)"
  log="$(ls -t "$DATA"/Documents/storyteller-*.log 2> /dev/null | head -n 1)"
  [ -z "$log" ] || : > "$log"
  if [ "$turn" = sample ]; then
    # Not from the first moment on: the system stops at every library while it is watched.
    pid="$(xcrun simctl launch "$UDID" "$APP_ID" | sed 's/.*: *//')"
    sample "$pid" 5 1 -mayDie -file "$OUT/samples/$label.txt" > /dev/null 2>&1
    return 0
  fi
  [ -z "$FILM_IT" ] || film_start
  from="$(now)"
  xcrun simctl launch "$UDID" "$APP_ID" > /dev/null
  marks=""
  while [ -z "$marks" ] && [ "$waited" -lt 16 ]; do
    sleep 0.5
    waited=$((waited + 1))
    log="$(ls -t "$DATA"/Documents/storyteller-*.log 2> /dev/null | head -n 1)"
    [ -z "$log" ] || marks="$(grep -h -o 'START {.*}' "$log" | tail -n 1)"
  done
  [ -z "$FILM_IT" ] || film_stop "$label.$turn"
  echo "$label $turn $from ${marks#START }" >> "$OUT/marks.txt"
}

echo "Starts by turns of $FIRST $OTHER, $TURNS turns, $(date "+%Y-%m-%d %H:%M")" | tee -a "$OUT/starts.txt"
echo "Before: $(uptime | sed 's/.*load/load/')" | tee -a "$OUT/starts.txt"
STARTED="$(date +%s)"
drive_phone "Storyteller speed Duo" && drive_build "$OUT" && drive_install "$LOOK_APP" || exit 2
FRAMES="$OUT/film-frames"
clang -fobjc-arc -framework Foundation -framework AVFoundation -framework CoreMedia -framework CoreVideo \
  -o "$FRAMES" "$HERE/film-frames.m" || { echo "film-frames would not build."; exit 2; }
drive_library "$OUT/library" "${LOOK_PORT:-8490}" || exit 2
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
allow_links
"$HINGE" -d "$UDID" portrait > /dev/null
fold closed || { echo "The Duo would not fold."; exit 2; }
drive_open 9 || exit 2
FILM_SCREEN="$(seen_screen | cut -d ' ' -f 6)"
ON=""
TURN=1
while [ "$TURN" -le "$TURNS" ]; do
  for LABEL in $FIRST $OTHER; do
    start_once "$LABEL" "$TURN" || exit 2
  done
  echo "turn $TURN: load $(uptime | sed 's/.*averages*: *//' | cut -d ' ' -f 1), $(($(date +%s) - STARTED)) s"
  TURN=$((TURN + 1))
done
if [ -n "$SAMPLE" ]; then
  for LABEL in $FIRST $OTHER; do start_once "$LABEL" sample; done
fi
# shellcheck disable=SC2086
node "$HERE/start-turns.mjs" "$OUT/marks.txt" "$FILMS" $FIRST $OTHER | tee -a "$OUT/starts.txt"
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
xcrun simctl shutdown "$UDID" > /dev/null 2>&1
echo "After: $(uptime | sed 's/.*load/load/'); $(($(date +%s) - STARTED)) seconds." | tee -a "$OUT/starts.txt"
