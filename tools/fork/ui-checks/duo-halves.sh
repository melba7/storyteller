#!/usr/bin/env bash
# Tries the switch "Books | Podcasts" with a finger: both halves live in the same four tabs, and
# each must keep its place while the other one is shown. On the closed Duo and then on the open one
# it scrolls a page, changes the half and changes back, opens a page in one half and changes, and
# goes through the other tabs, with a picture after every step.
#
#   duo-halves.sh [closed] [open] [keep]    (the helper gives LOOK_APP, LOOK_OUT, LOOK_PORT)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
source "$HERE/duo.sh"
source "$HERE/duo-drive.sh"
export PATH="$HOME/.maestro/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
WORDS=" $* "
has() { case "$WORDS" in *" $1 "*) return 0 ;; esac; return 1; }
has closed || has open || WORDS="$WORDS closed open "
FAILED=""
AT=""
step() {
  local name="$AT-$1"
  shift
  if "$@"; then echo "ok: $name"; else echo "FAILED: $name"; FAILED="$FAILED $name"; fi
  sleep 1.5
  picture "$name"
}
# Where the switch stands says how far its page is scrolled, and whether it is there.
switch_at() { where_is "section-switch-$1" 2> /dev/null; }
same_place() {
  if [ -n "$2" ] && [ "$2" = "$3" ]; then echo "ok: $AT-$1 at $2"
  else echo "FAILED: $AT-$1 stood at $2 and then at $3"; FAILED="$FAILED $AT-$1"; fi
}

walk() {
  local before after
  drive_open 9 || return 1
  echo "The screen is: $(seen_screen)"
  step 01-new true
  step 02-new-books tap_on "section-switch-books"
  step 03-new-again tap_on "section-switch-podcasts"
  # A little way down, so that the switch can still be tapped.
  step 04-library tap_on "^Library"
  swipe 160 330 160 300 0.5
  sleep 1
  before="$(switch_at books)"
  step 05-library-moved true
  step 06-library-books tap_on "section-switch-books"
  step 07-library-again tap_on "section-switch-podcasts"
  after="$(switch_at books)"
  same_place place-kept "$before" "$after"
  step 08-shows tap_on "Shows"
  step 09-home tap_on "^Home"
  step 10-home-books tap_on "section-switch-books"
  step 11-home-books-down scroll_down 1
  step 12-library-of-books tap_on "^Library"
  step 13-search-of-books tap_on "^Search"
  step 14-home-books-kept tap_on "^Home"
  step 15-home-books-up scroll_up 3
  step 16-home-again tap_on "section-switch-podcasts"
  step 17-library-first-page tap_on "^Library"
  # Fast taps there and back end where the last one says.
  tap_on "section-switch-books" && tap_on "section-switch-podcasts" && tap_on "section-switch-books"
  step 18-fast-taps true
  tap_on "section-switch-podcasts"
}

uptime
drive_phone "Storyteller halves Duo" && drive_build "${LOOK_OUT:?}" && drive_install "${LOOK_APP:?}" || exit 2
drive_library "$DRIVE_DIR/library" "${LOOK_PORT:-8490}" || exit 2
trap 'kill "$LIBRARY_SERVER" 2> /dev/null' EXIT
"$HINGE" -d "$UDID" portrait > /dev/null
if has closed; then
  AT=closed
  fold closed || exit 2
  walk
fi
if has open; then
  AT=open
  fold open || exit 2
  walk
fi
xcrun simctl terminate "$UDID" "$APP_ID" > /dev/null 2>&1
"$HINGE" -d "$UDID" closed > /dev/null
has keep || xcrun simctl shutdown "$UDID" > /dev/null 2>&1
uptime
[ -z "$FAILED" ] || { echo "Failed:$FAILED"; exit 1; }
echo "Both halves keep their place."
