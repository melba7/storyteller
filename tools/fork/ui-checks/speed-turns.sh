#!/usr/bin/env bash
# Two builds of the app by turns, on the paths one takes all day: how long nothing moves after a
# touch, and when the page is there and stands still. The Mac's own load moves such numbers a lot,
# so both builds are asked for the same steps one after the other, twice.
#
#   speed-turns.sh [with=LABEL] [turns=2] [runs=3] [open] [sample] STEP...
#
#   with=LABEL  the other build, an app of the helper beside LOOK_APP
#   STEP        tabs switch show row episode book player
#   sample      also writes what the app's threads did in the seconds around each touch
#
# The numbers are in LOOK_OUT/turns.txt, the samples in LOOK_OUT/samples.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-walk.sh"
source "$HERE/duo-drive.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
OUT="${LOOK_OUT:?}"
FILMS="$OUT/films"
RUNS=3
TURNS=2
OTHER=""
STEPS=""
OPEN=""
SAMPLE=""
for word in "$@"; do
  case "$word" in
    runs=[1-9]) RUNS="${word#runs=}" ;;
    turns=[1-9]) TURNS="${word#turns=}" ;;
    with=*) OTHER="${word#with=}" ;;
    open) OPEN=yes ;;
    sample) SAMPLE=yes ;;
    tabs | switch | show | row | episode | book | player) STEPS="$STEPS $word" ;;
    *) echo "There is no word $word."; exit 2 ;;
  esac
done
mkdir -p "$FILMS" "$OUT/samples"
APPS="$(cd "$(dirname "${LOOK_APP:?}")/.." && pwd)"
FIRST="$(basename "$(dirname "$LOOK_APP")")"

# Every film is written over the one before; what was read out of it stays.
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

# touched STEP "NAME X Y WAIT"... : the touches of one step, RUNS times over, in one film; and once
# more under `sample` when asked.
touched() {
  local step="$1" all="" i=0 touch at=1
  shift
  : > "$FILMS/$step.names"
  for touch in "$@"; do
    # shellcheck disable=SC2086
    set -- $touch
    echo "$1" >> "$FILMS/$step.names"
    all="$all tap $2 $3 wait $4"
  done
  film_start
  while [ "$i" -lt "$RUNS" ]; do
    # shellcheck disable=SC2086
    finger $all > /dev/null 2>&1
    i=$((i + 1))
  done
  film_stop "$LABEL.$TURN.$step"
  [ -n "$SAMPLE" ] && [ "$TURN" = 1 ] || return 0
  # shellcheck disable=SC2086
  set -- $all
  while [ $# -ge 5 ]; do
    # A busy Mac takes a second or two until it samples, and does not say when it begins.
    sample "$PID" 7 1 -mayDie -file "$OUT/samples/$LABEL.$(sed -n "${at}p" "$FILMS/$step.names").txt" > /dev/null 2>&1 &
    sleep 3
    finger tap "$2" "$3" wait "$5" > /dev/null 2>&1
    wait $!
    at=$((at + 1))
    shift 5
  done
}

link() { xcrun simctl openurl "$UDID" "storyteller://$1" > /dev/null 2>&1; }
at() { where_is "$1" || { echo "$1 was not found" >&2; return 1; }; }
# comes NAME: a busy Mac takes seconds for a page, so the next touch waits until it is there.
comes() { wait_for "$1" 15 && sleep 2; }

step_tabs() {
  local new library search home
  new="$(at "New")" && library="$(at "Library")" && search="$(at "Search")" && home="$(at "Home")" || return 1
  touched tabs "tab-New $new 1.6" "tab-Library $library 1.6" "tab-Search $search 1.6" "tab-Home $home 1.6"
}
step_switch() {
  local books podcasts
  tap_on "Home" && sleep 2
  books="$(at "section-switch-books")" && podcasts="$(at "section-switch-podcasts")" || return 1
  tap $books && sleep 4 && tap $podcasts && sleep 2
  touched switch "to-Books $books 2" "to-Podcasts $podcasts 2"
}
step_show() {
  local show back
  tap_on "Library" && comes "Bookmarks" && tap_on "Shows" && comes "The Harbour Log" || return 1
  # One of the first shows of the grid, by its name or by its newest episode.
  show="$(where_is "^The Copper Hour," 2> /dev/null || at "The Harbour Log")" || return 1
  tap $show && sleep 3
  back="$(at "Back")" || return 1
  tap $back && sleep 2
  touched show "show $show 2.6" "back-from-show $back 2"
  tap_on "Back" && sleep 2
}
step_row() {
  local row back
  link "podcasts/(tabs)/(library)/show/speed-show-01"
  sleep 4
  scroll_down 1 && sleep 2
  row="$(where_is "^3. The" 2> /dev/null || at "^2. The")" || return 1
  tap $row && sleep 3
  back="$(at "Back")" || return 1
  tap $back && sleep 2
  touched row "episode-from-show $row 2.6" "back-to-show $back 2"
  tap_on "Back" && sleep 2
}
step_episode() {
  local episode back
  tap_on "New" && comes "^1. The" || return 1
  episode="$(at "^1. The")" || return 1
  tap $episode && sleep 3
  back="$(at "Back")" || return 1
  tap $back && sleep 2
  touched episode "episode $episode 2.6" "back-from-episode $back 2"
}
step_book() {
  local book back
  link "/"
  comes "Orchard Hours" || return 1
  book="$(at "Orchard Hours")" || return 1
  tap $book && sleep 3
  back="$(at "Back")" || return 1
  tap $back && sleep 2
  touched book "book $book 2.6" "back-from-book $back 2"
}
# The mini player's middle opens the player, and its Close closes it.
step_player() {
  local mini shut
  link "podcasts/(tabs)/(library)/episode/speed-episode-01-003"
  sleep 4
  tap_on "^Play" && sleep 4 && tap_on "^Pause" && sleep 1
  tap_on "Home" && sleep 2
  mini="$(at "podcasts-mini-player")" || return 1
  tap $mini && sleep 3
  shut="$(at "Close")" || return 1
  tap $shut && sleep 2
  touched player "player $mini 2.4" "player-closes $shut 2"
}

echo "Speed by turns of $FIRST${OTHER:+ and $OTHER}, $TURNS turns of $RUNS, $(date "+%Y-%m-%d %H:%M")" | tee -a "$OUT/turns.txt"
echo "Before: $(uptime | sed 's/.*load/load/')" | tee -a "$OUT/turns.txt"
STARTED="$(date +%s)"
drive_phone "Storyteller speed Duo" && drive_build "$OUT" && drive_install "$LOOK_APP" || exit 2
FRAMES="$OUT/film-frames"
clang -fobjc-arc -framework Foundation -framework AVFoundation -framework CoreMedia -framework CoreVideo \
  -o "$FRAMES" "$HERE/film-frames.m" || { echo "film-frames would not build."; exit 2; }
drive_library "$OUT/library" "${LOOK_PORT:-8490}" || exit 2
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
case "$STEPS" in *book* | *switch*)
  node "$HERE/tour-books.mjs" --out "$OUT/books" > /dev/null &&
    cp -R "$OUT/books/books" "$DATA/Documents/" &&
    sqlite3 -bail "$DATA/Documents/SQLite/storyteller.db" < "$OUT/books/seed.sql" ||
    { echo "The books could not be added."; exit 2; } ;;
esac
allow_links
"$HINGE" -d "$UDID" portrait > /dev/null
if [ -n "$OPEN" ]; then fold open; else fold closed; fi || { echo "The Duo would not fold."; exit 2; }

DRIVE_MARK=1
TURN=1
while [ "$TURN" -le "$TURNS" ]; do
  for LABEL in $FIRST $OTHER; do
    # Over the one that is there, so the library stays.
    xcrun simctl install "$UDID" "$APPS/$LABEL/Storyteller.app" || { echo "There is no app $LABEL."; exit 2; }
    drive_open 9 || exit 2
    PID="$(pgrep -f "$UDID/.*/Storyteller.app/Storyteller" | head -n 1)"
    FILM_SCREEN="$(seen_screen | cut -d ' ' -f 6)"
    for STEP in $STEPS; do
      "step_$STEP" || echo "$LABEL, turn $TURN: $STEP was not measured"
    done
    echo "$LABEL, turn $TURN: load $(uptime | sed 's/.*averages*: *//' | cut -d ' ' -f 1), $(($(date +%s) - STARTED)) s"
  done
  TURN=$((TURN + 1))
done
# shellcheck disable=SC2086
node "$HERE/speed-turns.mjs" "$FILMS" $FIRST $OTHER | tee -a "$OUT/turns.txt"
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
"$HINGE" -d "$UDID" closed > /dev/null
xcrun simctl shutdown "$UDID" > /dev/null 2>&1
echo "After: $(uptime | sed 's/.*load/load/'); $(($(date +%s) - STARTED)) seconds." | tee -a "$OUT/turns.txt"
