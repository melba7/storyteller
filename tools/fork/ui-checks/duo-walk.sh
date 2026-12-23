#!/usr/bin/env bash
# The part of the picture tour that looks at the iPhone Duo open, and closed or open on its side.
# tour.sh reads this file with `source` and calls walk_duo after its flows.
#
# Maestro cannot tap on the open Duo: it takes the size of the closed screen for the window's. And
# it cannot turn a Duo. So here the tour goes from page to page by the app's own links. On the
# reader and the player it also folds and unfolds the phone, or lays it on its other side, because
# their layout changes most.

# iOS asks before a link opens an app, unless the answer is already written down.
allow_links() {
  xcrun simctl spawn "$UDID" defaults write com.apple.launchservices.schemeapproval \
    "com.apple.CoreSimulator.CoreSimulatorBridge-->storyteller" -string "$APP_ID"
}

# visit NAME PATH [SECONDS]: opens a page of the running app and takes its picture after a while.
visit() {
  xcrun simctl openurl "$UDID" "storyteller://$2" || echo "The simulator would not open $2."
  sleep "${3:-5}"
  shot "$1"
}

# turn NAME: the page that is open, folded and then unfolded again, or on the other side of a phone
# that lies.
turn() {
  if [ -n "$LYING" ]; then
    turn_phone landscape-right && shot "$1-other-side"
    turn_phone landscape-left
    return
  fi
  fold closed && shot "$1-folded"
  fold open && shot "$1-unfolded"
}

# folds NAME: the page that is open, closed and opened twelve times, faster than anybody would. iOS
# ends an app that has not drawn itself for the other screen after five seconds. A simulator lets
# it live, but SpringBoard writes the same line.
folds() {
  local start late
  start="$(date "+%Y-%m-%d %H:%M:%S")"
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do
    "$HINGE" -d "$UDID" closed > /dev/null
    sleep 1.5
    "$HINGE" -d "$UDID" flat > /dev/null
    sleep 1.5
  done
  sleep 6
  late="$(xcrun simctl spawn "$UDID" log show --start "$start" --predicate \
    'process == "SpringBoard" AND eventMessage CONTAINS "provision violated"' | grep -c "$APP_ID")"
  echo "$1: closed and opened 12 times, $late times too slow for iOS."
  [ "$late" = 0 ] || FAILED="$FAILED $1"
  shot "$1"
}

fresh() {
  xcrun simctl launch --terminate-running-process "$UDID" "$APP_ID" > /dev/null
  sleep 6
}

walk_duo() {
  allow_links
  [ "$FOLD" != duo-open ] || fold open || return 1
  [ -z "$LYING" ] || turn_phone landscape-left || return 1

  local lamp salt show episode podcasts="$DATA/Documents/SQLite/podcasts.db"
  lamp="$(ask "SELECT uuid FROM book WHERE title = '$IMPORTED'")"
  salt="$(ask "SELECT uuid FROM book WHERE title = 'The Salt Road'")"
  fresh
  visit o01-books-home "/"
  [ -z "$LYING" ] || turn o19-books-home
  visit o02-book "book/$salt"
  visit o03-shelf "shelf/on-device"
  visit o04-search "search"
  fresh
  visit o05-settings "settings"
  visit o16-listening-stats "listening-stats"
  fresh
  visit o11-themes "custom-theme"
  fresh
  visit o12-new-theme "custom-theme/new"
  fresh
  visit o13-fonts "custom-fonts"
  fresh
  visit o14-log "log"
  fresh
  # The first book after a start waits until iOS has started its web view. That takes a simulator
  # up to ten seconds.
  visit o06-reader "read/$lamp?format=readaloud" 14
  turn o07-reader
  visit o08-contents "navigation-menu/toc?uuid=$lamp&format=readaloud&mode=text"
  fresh
  visit o17-search-in-book "navigation-menu/search?uuid=$lamp&format=readaloud&mode=text"
  fresh
  visit o18-previously "navigation-menu/previously?uuid=$lamp&format=readaloud"
  fresh
  visit o15-reading-settings "reading-settings"
  fresh
  visit o09-player "listen/$lamp?format=readaloud"
  turn o10-player

  show="$(sqlite3 "$podcasts" "SELECT id FROM shows WHERE title = 'The Harbour Log'" 2> /dev/null)"
  if [ -z "$show" ]; then
    echo "No show is followed, so the Podcasts pages are left out."
    return 0
  fi
  episode="$(sqlite3 "$podcasts" "SELECT id FROM episodes WHERE show_id = '$show' ORDER BY published_at DESC LIMIT 1")"
  fresh
  visit o20-home "podcasts/(tabs)/(home)"
  visit o31-new "podcasts/(tabs)/(new)"
  visit o21-library "podcasts/(tabs)/(library)"
  visit o22-shows "podcasts/(tabs)/(library)/shows"
  [ -z "$LYING" ] || turn o29-shows
  visit o23-show "podcasts/(tabs)/(library)/show/$(encoded "$show")"
  visit o24-episode "podcasts/(tabs)/(library)/episode/$(encoded "$episode")"
  visit o25-search "podcasts/(tabs)/(search)"
  visit o26-profile "podcasts/account"
  # With the flow podcasts-player in the same run there is an episode in it.
  fresh
  visit o27-player "podcasts/player"
  turn o28-player
  visit o30-transcript "podcasts/transcript"
  [ -z "$LYING" ] || return 0
  fresh
  visit o32-new-again "podcasts/(tabs)/(new)"
  folds o33-folds
}

encoded() { node -p 'encodeURIComponent(process.argv[1])' "$1"; }
