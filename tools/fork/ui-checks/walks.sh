#!/usr/bin/env bash
# Walks of duo-steps.sh, one after the other, without the helper on Mo's Mac: for the "UI checks"
# workflow on GitHub, when that Mac can't be reached. A walk is a line of duo-steps.sh's words, and
# ";" stands between two walks.
#
#   walks.sh --app PATH/Storyteller.app --results DIR --walks "library=look page=player wait=2 shot; start shot"
#
# Each walk has a folder of its own in DIR (walk-1, walk-2 and so on) with run.log and pics/. On
# GitHub the logs, the pictures and the films are also written into the job's log, as tour.sh does.
# It exits 1 when a step of a walk failed.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="" RESULTS="" WALKS=""
while [ $# -gt 1 ]; do
  case "$1" in
    --app) APP="$2" ;;
    --results) RESULTS="$2" ;;
    --walks) WALKS="$2" ;;
    *) echo "There is no option $1."; exit 2 ;;
  esac
  shift 2
done
[ -d "$APP" ] && [ -n "$RESULTS" ] && [ -n "$WALKS" ] || { echo "Say --app, --results and --walks."; exit 2; }
# The words are parted at their spaces on purpose, and a "*" is no file's name.
set -f
FAILED=""
NUMBER=0
while read -r WALK; do
  [ -n "$WALK" ] || continue
  NUMBER=$((NUMBER + 1))
  OUT="$RESULTS/walk-$NUMBER"
  mkdir -p "$OUT"
  echo "=== WALK $NUMBER: $WALK"
  # shellcheck disable=SC2086
  LOOK_APP="$APP" LOOK_OUT="$OUT" LOOK_PORT=8490 "$HERE/duo-steps.sh" $WALK < /dev/null > "$OUT/run.log" 2>&1 || FAILED="$FAILED $NUMBER"
  cat "$OUT/run.log"
  rm -f "$OUT/pics.tar"
  [ -n "${CI:-}" ] || continue
  find "$OUT/pics" -name "*.jpg" -o -name "*.mov" | sort | while read -r PICTURE; do
    echo "=== IMAGE walk-$NUMBER-$(basename "$PICTURE") BEGIN"
    base64 -i "$PICTURE" | fold -w 1000
    echo "=== IMAGE END"
  done
done <<< "$(echo "$WALKS" | tr ';' '\n')"
[ -z "$FAILED" ] || { echo "Walks with a step that failed:$FAILED"; exit 1; }
echo "Every step of every walk did what it says."
