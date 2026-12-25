#!/usr/bin/env bash
# The picture tour on one of the Mac's lanes, so that three can run side by side (see README.md).
# It takes plain words, because the helper on the Mac hands on nothing else:
#
#   tour-lane.sh [flows=duo-closed,measured,books-home,books-page] [look=light|dark] [text=extra-large]
#
# The rest comes from the helper: LOOK_APP (the built app), LOOK_OUT (where the pictures go),
# LOOK_SIM (the lane's name) and LOOK_PORT (the first of its ten ports).
set -u
for name in LOOK_APP LOOK_OUT LOOK_SIM LOOK_PORT; do
  [ -n "${!name:-}" ] || { echo "$name is not set." >&2; exit 2; }
done
options=()
for word in "$@"; do
  value="${word#*=}"
  case "$word" in
    flows=*) options+=(--flows "${value//,/ }") ;;
    look=*) options+=(--appearance "$value") ;;
    text=*) options+=(--text-size "$value") ;;
    *) echo "\"$word\" is not understood. Known: flows= look= text=" >&2; exit 2 ;;
  esac
done
# An empty list is an unknown name for the Mac's old bash.
exec "$(dirname "$0")/tour.sh" ${options[@]+"${options[@]}"}
