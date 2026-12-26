#!/usr/bin/env bash
# The simulators these checks have made on the Mac ("Storyteller lane 2 Duo", "Storyteller speed
# Duo" and so on) and the room each of them takes, biggest first. With `clear=` those whose names
# hold one of the words are ended and thrown away; a check that needs one makes it again. It never
# touches a simulator with another name.
#
#   sims.sh
#   sims.sh clear=lane-3,lane-4,halves
set -u
PLACE="$HOME/Library/Developer/CoreSimulator/Devices"

# ours: "UDID NAME" of every simulator whose name begins with "Storyteller ".
ours() {
  xcrun simctl list devices | sed -nE \
    's/^ *(Storyteller [A-Za-z0-9 ]+) \(([0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12})\).*/\2 \1/p'
}

room() { df -h "$HOME" | awk 'NR == 2 { print $4 }'; }

echo "Free on the Mac: $(room)"
WORDS="$(echo "${1:-}" | sed -n 's/^clear=//p' | tr ',' '\n' | tr '-' ' ')"
ours | while read -r id name; do
  size="$(du -sm "$PLACE/$id" 2> /dev/null | cut -f 1)"
  gone=""
  while read -r word; do
    [ -n "$word" ] || continue
    case "$name " in *" $word "*) gone=yes ;; esac
  done <<< "$WORDS"
  if [ -n "$gone" ]; then
    xcrun simctl shutdown "$id" > /dev/null 2>&1
    xcrun simctl delete "$id" && echo "$size MB  $name  thrown away"
  else
    echo "$size MB  $name"
  fi
done | sort -rn
echo "Free on the Mac: $(room)"
