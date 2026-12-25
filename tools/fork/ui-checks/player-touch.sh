#!/usr/bin/env bash
# What both players do under a finger, with a picture after each touch. player-touch.mjs does the
# work and names the parts.
#
#   LOOK_APP=PATH LOOK_OUT=FOLDER player-touch.sh [podcast] [book] [mini]
set -u
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
exec node "$(cd "$(dirname "$0")" && pwd)/player-touch.mjs" "$@"
