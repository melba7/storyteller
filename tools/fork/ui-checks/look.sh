#!/usr/bin/env bash
# Takes pictures of the app's pages on an iPhone Duo simulator, in the positions one asks for, in
# about two seconds each. README.md says how to order them. look.mjs does the work.
#
#   LOOK_APP=PATH LOOK_OUT=FOLDER look.sh pages=home,show at=closed,open look=dark
set -u
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
exec node "$(cd "$(dirname "$0")" && pwd)/look.mjs" "$@"
