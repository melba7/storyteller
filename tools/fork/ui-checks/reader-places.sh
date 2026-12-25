#!/usr/bin/env bash
# Whether the reader keeps its place when an iPhone Duo folds. reader-places.mjs does the work.
#
#   LOOK_APP=PATH LOOK_OUT=FOLDER reader-places.sh
set -u
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
exec node "$(cd "$(dirname "$0")" && pwd)/reader-places.mjs" "$@"
