#!/usr/bin/env bash
# Whether the reader keeps its place when an iPhone Duo folds, and some of its touches.
# reader-places.mjs does the work and names the parts.
#
#   LOOK_APP=PATH LOOK_OUT=FOLDER reader-places.sh [places] [touch] [sepia] [font]
set -u
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
exec node "$(cd "$(dirname "$0")" && pwd)/reader-places.mjs" "$@"
