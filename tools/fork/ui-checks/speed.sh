#!/usr/bin/env bash
# Measures how fast the app is, on an iPhone Duo simulator of its own ("Storyteller speed Duo")
# with a big made-up library: 40 shows with 2,400 episodes, ten books and one read-aloud book. It
# films the screen (xcrun simctl io recordVideo), reads the film (film-frames.m, speed-read.mjs)
# and says for every step how long it took until the page was there and until it stood still, and
# how many pictures a scroll dropped. Each number is the median of the runs, with the lowest and
# highest and the Mac's load beside it. The numbers are in LOOK_OUT/speed.txt.
#
#   speed.sh [runs=3] [open] [films] [keep] [short]   (the helper gives LOOK_APP, LOOK_OUT, LOOK_PORT)
#
# "open" measures on the open Duo instead of the closed one. "films" keeps the films. "keep"
# leaves the simulator running. "short" measures only a show's page and the scroll through it,
# with "folds" the unfolding and folding on Home too, and with "noshow" not the show and the scroll.
# "sample" also writes what the app's threads did during a second scroll (LOOK_OUT/samples).
# The app's own pages ask nothing of the internet here, but the New page reads Apple's charts when
# the Mac is online. Compare two builds only with the same words and a like load.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-walk.sh"
source "$HERE/duo-drive.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
OUT="${LOOK_OUT:?}"
PORT="${LOOK_PORT:-8490}"
FILMS="$OUT/films"
RUNS=3
WORDS=" $* "
has() { case "$WORDS" in *" $1 "*) return 0 ;; esac; return 1; }
for word in "$@"; do case "$word" in runs=[1-9]) RUNS="${word#runs=}" ;; esac; done
mkdir -p "$FILMS"
: > "$OUT/speed.txt"

load() { uptime | sed 's/.*averages*: *//' | cut -d ' ' -f 1; }
times() { local i=0; while [ "$i" -lt "$RUNS" ]; do printf '%s ' "$1"; i=$((i + 1)); done; }

# film_start NAME films the screen FILM_SCREEN; film_stop NAME ends the film and reads it.
film_start() {
  local waited=0
  xcrun simctl io "$UDID" recordVideo --display="$FILM_SCREEN" --codec h264 --force "$FILMS/$1.mov" 2> "$FILMS/$1.err" &
  FILM=$!
  while ! grep -q "Recording started" "$FILMS/$1.err" 2> /dev/null && [ "$waited" -lt 80 ]; do
    sleep 0.1
    waited=$((waited + 1))
  done
  sleep 0.5
}
film_stop() {
  kill -INT "$FILM" 2> /dev/null
  wait "$FILM" 2> /dev/null
  "$FRAMES" "$FILMS/$1.mov" > "$FILMS/$1.txt" 2> "$FILMS/$1.read-err" || echo "The film $1 could not be read."
  has films || rm -f "$FILMS/$1.mov"
}

# number NAME UNIT VALUES...: one line of the result, the median with its spread and the load.
number() {
  local name="$1" unit="$2" found
  shift 2
  found="$(node "$HERE/speed-read.mjs" median "$@")"
  printf '%-36s %6s %s  (%s to %s; runs: %s)  load %s\n' "$name" "${found%% *}" "$unit" \
    "$(echo "$found" | cut -d ' ' -f 2)" "$(echo "$found" | cut -d ' ' -f 3)" "$*" "$(load)" | tee -a "$OUT/speed.txt"
}
# every N OF FIELD FILE: field FIELD of the lines N, N+OF, N+2*OF... of a file (N from 1).
every() { awk -v n="$1" -v of="$2" -v field="$3" 'NR % of == n % of { print $field }' "$4" | tr '\n' ' '; }

# touched NAME STEPS... : films the steps of one finger, then says the time of each kind of step.
# STEPS is "LABEL X Y WAIT" four words at a time; the steps are done RUNS times over.
touched() {
  local film="$1" labels="" steps="" count=0 n=1 label
  shift
  while [ $# -ge 4 ]; do
    labels="$labels $1"
    steps="$steps tap $2 $3 wait $4"
    count=$((count + 1))
    shift 4
  done
  film_start "$film"
  finger $(times "$steps") > "$FILMS/$film.touches" 2>&1
  film_stop "$film"
  node "$HERE/speed-read.mjs" touches "$FILMS/$film.txt" > "$FILMS/$film.ms"
  [ "$(wc -l < "$FILMS/$film.ms" | tr -d ' ')" = $((count * RUNS)) ] ||
    echo "The film $film shows $(wc -l < "$FILMS/$film.ms" | tr -d ' ') touches, not $((count * RUNS))." | tee -a "$OUT/speed.txt"
  for label in $labels; do
    number "$label, page there" ms $(every "$n" "$count" 2 "$FILMS/$film.ms")
    number "$label, standing still" ms $(every "$n" "$count" 3 "$FILMS/$film.ms")
    n=$((n + 1))
  done
}

# changed NAME SECONDS COMMAND...: films a step that is no touch, RUNS times, counted from the
# first change of the screen, or with FROM=light from when the filmed screen came on. AFTER (a
# function, when set) puts things back between two runs, and READY waits for a slow step's end.
changed() {
  local name="$1" seconds="$2" i=1 page="" still="" found
  shift 2
  while [ "$i" -le "$RUNS" ]; do
    film_start "$name-$i"
    "$@" > /dev/null 2>&1
    sleep "$seconds"
    [ -z "${READY:-}" ] || "$READY"
    film_stop "$name-$i"
    found="$(node "$HERE/speed-read.mjs" "${FROM:-change}" "$FILMS/$name-$i.txt")"
    page="$page $(echo "$found" | cut -d ' ' -f 2)"
    still="$still $(echo "$found" | cut -d ' ' -f 3)"
    [ -z "${AFTER:-}" ] || "$AFTER"
    i=$((i + 1))
  done
  number "$name, page there" ms $page
  number "$name, standing still" ms $still
}

link() { xcrun simctl openurl "$UDID" "storyteller://$1" > /dev/null 2>&1; }
start_app() {
  SIMCTL_CHILD_DYLD_INSERT_LIBRARIES="$EYES" SIMCTL_CHILD_DUO_EYES_MARK=1 xcrun simctl launch "$UDID" "$APP_ID"
}
end_app() { xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1; sleep 2; }

echo "Speed of $(basename "$(dirname "${LOOK_APP:?}")"), $RUNS runs each, $(date "+%Y-%m-%d %H:%M")" | tee -a "$OUT/speed.txt"
echo "Before: $(uptime | sed 's/.*load/load/'); other lanes: $(ls "$OUT/../../running" 2> /dev/null | tr '\n' ' ')" | tee -a "$OUT/speed.txt"
STARTED="$(date +%s)"
drive_phone "Storyteller speed Duo" && drive_build "$OUT" && drive_install "$LOOK_APP" || exit 2
FRAMES="$OUT/film-frames"
clang -fobjc-arc -framework Foundation -framework AVFoundation -framework CoreMedia -framework CoreVideo \
  -o "$FRAMES" "$HERE/film-frames.m" || { echo "film-frames would not build."; exit 2; }

# --- The made-up library -------------------------------------------------------------------------
drive_library "$OUT/library" "$PORT" || exit 2
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
MADE="$OUT/books"
BOOKS="$DATA/Documents/SQLite/storyteller.db"
node "$HERE/tour-books.mjs" --out "$MADE" > /dev/null || { echo "The books could not be made."; exit 2; }
for wav in "$MADE"/epub/OEBPS/audio/*.wav; do afconvert -f m4af -d aac "$wav" "${wav%.wav}.m4a" && rm -f "$wav"; done
(cd "$MADE/epub" && zip -q -X -0 ../lamp.epub mimetype && zip -q -X -r ../lamp.epub META-INF OEBPS) || exit 2
cp -R "$MADE/books" "$DATA/Documents/" && sqlite3 -bail "$BOOKS" < "$MADE/seed.sql" || { echo "The books could not be added."; exit 2; }
allow_links
"$HINGE" -d "$UDID" portrait > /dev/null
if has open; then fold open; else fold closed; fi || { echo "The Duo would not fold."; exit 2; }
DRIVE_MARK=1
drive_open 10 || exit 2
mkdir -p "$DATA/Documents/Inbox" && cp "$MADE/lamp.epub" "$DATA/Documents/Inbox/"
xcrun simctl openurl "$UDID" "file://$DATA/Documents/Inbox/lamp.epub" > /dev/null 2>&1
waited=0
while [ "$(sqlite3 "file:$BOOKS?immutable=1" "SELECT count(*) FROM book WHERE title = 'The Lamp at Gull Point'" 2> /dev/null)" != 1 ] && [ "$waited" -lt 40 ]; do
  sleep 1
  waited=$((waited + 1))
done
LAMP="$(sqlite3 "file:$BOOKS?immutable=1" "SELECT uuid FROM book WHERE title = 'The Lamp at Gull Point'" 2> /dev/null)"
FILM_SCREEN="$(seen_screen | cut -d ' ' -f 6)"
SIZE="$(seen_screen)"
W="$(echo "$SIZE" | cut -d ' ' -f 2)"
H="$(echo "$SIZE" | cut -d ' ' -f 3)"
echo "Set up in $(($(date +%s) - STARTED)) seconds. The screen is: $SIZE" | tee -a "$OUT/speed.txt"

# --- Cold start -----------------------------------------------------------------------------------
if ! has short; then
link "podcasts/(tabs)/(home)"
sleep 3
end_app
# A busy Mac takes long to start the app, so the film goes on until the page has its names.
started() {
  local waited=0
  while [ "$(names 2> /dev/null | wc -l)" -lt 12 ] && [ "$waited" -lt 30 ]; do
    sleep 1
    waited=$((waited + 1))
  done
  sleep 3
}
AFTER=end_app
READY=started
changed "cold start" 3 start_app
AFTER=""
READY=""
fi

# --- Tab to tab, a show, an episode, a book --------------------------------------------------------
drive_open 8
where_is "Library" > /dev/null 2>&1 || { link "podcasts/(tabs)/(home)"; sleep 3; }
tabs() {
  NEW="$(where_is "New")" && LIBRARY="$(where_is "Library")" && SEARCH="$(where_is "Search")" && HOME_TAB="$(where_is "Home")" &&
    touched tabs "tab-New" $NEW 2.5 "tab-Library" $LIBRARY 2.5 "tab-Search" $SEARCH 2.5 "tab-Home" $HOME_TAB 2.5
}
has short || tabs || echo "tabs: not measured, a tab was not found" | tee -a "$OUT/speed.txt"

show() {
  tap_on "Library" && sleep 2 && tap_on "Shows" && sleep 3 || return 1
  # One of the first shows of the grid, by its name or by its newest episode (as speed-turns.sh).
  SHOW="$(where_is "^The Copper Hour," 2> /dev/null || where_is "The Harbour Log")" || return 1
  tap $SHOW && sleep 3
  BACK="$(where_is "Back")" || return 1
  tap $BACK && sleep 2
  touched show "show" $SHOW 3 "back-from-show" $BACK 2
}
has noshow || show || echo "show: not measured, something was not found" | tee -a "$OUT/speed.txt"
# The newest episodes are at the top of New in every position of the phone.
episode() {
  tap_on "New" && sleep 3 || return 1
  EPISODE="$(where_is "^1. The")" || return 1
  tap $EPISODE && sleep 3
  picture episode-from-new
  BACK="$(where_is "Back")" || return 1
  tap $BACK && sleep 2
  touched episode "episode" $EPISODE 3 "back-from-episode" $BACK 2
}
has short || episode || echo "episode: not measured, something was not found" | tee -a "$OUT/speed.txt"

# --- A long list ------------------------------------------------------------------------------------
scroll() {
  [ -n "${SHOW:-}" ] || return 1
  tap_on "Library" && sleep 2
  tap $SHOW && sleep 3
  film_start scroll
  finger $(times "swipe $((W / 2 - 40)) $((H * 78 / 100)) $((W / 2 - 40)) $((H * 22 / 100)) 1.5 wait 2.0") > /dev/null 2>&1
  film_stop scroll
  node "$HERE/speed-read.mjs" scroll "$FILMS/scroll.txt" 1.5 > "$FILMS/scroll.ms"
  number "scroll 60 episodes, pictures of 90" "" $(every 1 1 1 "$FILMS/scroll.ms")
  number "scroll 60 episodes, dropped" pictures $(every 1 1 2 "$FILMS/scroll.ms")
  number "scroll 60 episodes, longest gap" ms $(every 1 1 3 "$FILMS/scroll.ms")
  has sample || return 0
  # What the app's threads do while the list goes on scrolling. A busy Mac takes a second or two
  # until it samples, and does not say when it begins.
  local pid
  pid="$(pgrep -f "$UDID/.*/Storyteller.app/Storyteller" | head -n 1)"
  mkdir -p "$OUT/samples"
  local up="swipe $((W / 2 - 40)) $((H * 78 / 100)) $((W / 2 - 40)) $((H * 22 / 100)) 1.5 wait 0.2"
  local down="swipe $((W / 2 - 40)) $((H * 22 / 100)) $((W / 2 - 40)) $((H * 78 / 100)) 1.5 wait 0.2"
  # Up and down for twenty seconds, so that the ten sampled ones lie in them whenever they begin.
  finger $up $down $up $down $up $down $up $down $up $down $up $down > /dev/null 2>&1 &
  sample "$pid" 10 1 -mayDie -file "$OUT/samples/scroll.txt" > /dev/null 2>&1
  wait $!
}
has noshow || scroll || echo "scroll: not measured" | tee -a "$OUT/speed.txt"
book() {
  link "/"
  sleep 4
  picture books-home
  BOOK="$(where_is "Orchard Hours")" || return 1
  tap $BOOK && sleep 3
  picture book
  BACK="$(where_is "Back")" || return 1
  tap $BACK && sleep 2
  touched book "book" $BOOK 3 "back-from-book" $BACK 2
}
has short || book || echo "book: not measured, it was not found" | tee -a "$OUT/speed.txt"

if ! has short; then
# --- Both players ------------------------------------------------------------------------------------
leave() { link "podcasts/(tabs)/(home)"; sleep 3; }
AFTER=leave
if [ -n "$LAMP" ]; then changed "book player" 5 link "listen/$LAMP?format=readaloud"
else echo "book player: not measured, the read-aloud book was not imported" | tee -a "$OUT/speed.txt"; fi
link "podcasts/(tabs)/(library)/episode/speed-episode-01-003"
sleep 4
picture episode
if tap_on "^Play"; then
  sleep 4
  picture episode-playing
  leave
  changed "podcast player" 5 link "podcasts/player"
else
  echo "podcast player: not measured, the episode's Play button was not found" | tee -a "$OUT/speed.txt"
  names | grep -i play
fi
AFTER=""

fi
if ! has short || has folds; then
# --- Unfolding and folding ----------------------------------------------------------------------------
# A whole run comes from the player to Home.
has short && { link "podcasts/(tabs)/(home)"; sleep 3; }
"$HINGE" -d "$UDID" closed > /dev/null
sleep 6
unfold() { "$HINGE" -d "$UDID" flat; }
refold() { "$HINGE" -d "$UDID" closed; }
shut() { refold > /dev/null; sleep 4; }
unshut() { unfold > /dev/null; sleep 4; }
FILM_SCREEN="$(screen_id "$UDID" "{2007, 2853}")"
AFTER=shut
FROM=light
changed "unfold" 5 unfold
unshut
FILM_SCREEN="$(screen_id "$UDID" "{1398, 2034}")"
AFTER=unshut
changed "fold" 5 refold
AFTER=""
fi

end_app
"$HINGE" -d "$UDID" closed > /dev/null
has keep || xcrun simctl shutdown "$UDID" > /dev/null 2>&1
echo "After: $(uptime | sed 's/.*load/load/'); the whole run took $(($(date +%s) - STARTED)) seconds." | tee -a "$OUT/speed.txt"
