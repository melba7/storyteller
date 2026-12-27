#!/usr/bin/env bash
# Walks of duo-steps.sh, one after the other, without the helper on Mo's Mac: for the "UI checks"
# workflow on GitHub, when that Mac can't be reached. A walk is a line of duo-steps.sh's words, and
# ";" stands between two walks.
#
#   walks.sh --app PATH/Storyteller.app --results DIR --walks "library=look page=player wait=2 shot; start shot"
#
# Each walk has a folder of its own in DIR (walk-1, walk-2 and so on) with run.log and pics/. On
# GitHub the logs, the pictures, the films and the lists of what stood where (NAME.json.gz) are also
# written into the job's log, as tour.sh does. It exits 1 when a step of a walk failed.
#
# A simulator that has just started keeps the whole Mac busy for minutes, and a touch comes late then.
# So it is started once and stays on between the walks, and the first walk waits up to two minutes for
# the Mac to be calm.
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

# walk FOLDER WORD...: one walk whose simulator stays on.
walk() {
  local out="$1" first=""
  shift
  mkdir -p "$out"
  [ "$1" != library=look ] || { first=library=look && shift; }
  # shellcheck disable=SC2086
  LOOK_APP="$APP" LOOK_OUT="$out" LOOK_PORT=8490 "$HERE/duo-steps.sh" $first keep "$@" < /dev/null > "$out/run.log" 2>&1
}
load() { sysctl -n vm.loadavg | awk '{ print int($2) }'; }

walk "$RESULTS/before" library=look quiet wait=1 || cat "$RESULTS/before/run.log"
"$HERE/mac-load.sh"
WAITED=0
# GitHub's Macs stay busy for as long as a simulator is on, so a longer wait brings nothing there.
while [ "$(load)" -gt 12 ] && [ "$WAITED" -lt 120 ]; do sleep 15; WAITED=$((WAITED + 15)); done
echo "The walks begin after $WAITED seconds, load $(load)."
"$HERE/mac-load.sh"
FAILED=""
NUMBER=0
while read -r WALK; do
  [ -n "$WALK" ] || continue
  NUMBER=$((NUMBER + 1))
  OUT="$RESULTS/walk-$NUMBER"
  echo "=== WALK $NUMBER: $WALK"
  # shellcheck disable=SC2086
  walk "$OUT" $WALK || FAILED="$FAILED $NUMBER"
  cat "$OUT/run.log"
  rm -f "$OUT/pics.tar"
  [ -n "${CI:-}" ] || continue
  find "$OUT/pics" -name "*.jpg" -o -name "*.mov" | sort | while read -r PICTURE; do
    echo "=== IMAGE walk-$NUMBER-$(basename "$PICTURE") BEGIN"
    base64 -i "$PICTURE" | fold -w 1000
    echo "=== IMAGE END"
  done
  find "$OUT/pics" -name "*-shot.json" | sort | while read -r LIST; do
    echo "=== IMAGE walk-$NUMBER-$(basename "$LIST").gz BEGIN"
    gzip -c "$LIST" | base64 | fold -w 1000
    echo "=== IMAGE END"
  done
done <<< "$(echo "$WALKS" | tr ';' '\n')"
[ -z "$FAILED" ] || { echo "Walks with a step that failed:$FAILED"; exit 1; }
echo "Every step of every walk did what it says."
