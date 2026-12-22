#!/usr/bin/env bash
# Puts the entitlements into an archive that was built without signing, before Xcode's export signs
# it for the App Store. The export takes them from the signature that is there, and an unsigned app
# has none, so the app and its Home Screen widget would lose the keychain item they share. The
# signature made here is an "ad hoc" one, which needs no certificate and which the export replaces.
#
#   sign-for-export.sh ARCHIVE IOS_FOLDER
#
# ARCHIVE is the .xcarchive, IOS_FOLDER the generated Xcode project's folder. It is used by
# .github/workflows/testflight.yml and by the TestFlight scripts on a Mac.
set -euo pipefail

stop() { echo "$1" >&2; exit 1; }

[ $# -eq 2 ] || stop "Usage: sign-for-export.sh ARCHIVE IOS_FOLDER"
APP="$(find "$1/Products/Applications" -maxdepth 1 -name '*.app' 2> /dev/null | head -n 1)"
[ -n "$APP" ] || stop "There is no app in $1."

# The entitlements file that prebuild wrote for a target: <target>/<target>.entitlements.
entitlements() {
  local file="$2/$1/$1.entitlements"
  [ -f "$file" ] || stop "$1 has no entitlements file at $file."
  echo "$file"
}

# What is inside something is signed before the thing that holds it.
find "$APP/Frameworks" -maxdepth 1 \( -name '*.framework' -o -name '*.dylib' \) 2> /dev/null | sort |
  while read -r code; do
    codesign --force --sign - "$code"
  done
for extension in "$APP"/PlugIns/*.appex; do
  [ -d "$extension" ] || continue
  file="$(entitlements "$(basename "$extension" .appex)" "$2")"
  codesign --force --sign - --generate-entitlement-der --entitlements "$file" "$extension"
done
file="$(entitlements "$(basename "$APP" .app)" "$2")"
codesign --force --sign - --generate-entitlement-der --entitlements "$file" "$APP"
echo "Signed $(basename "$APP") with its entitlements, for the export."
