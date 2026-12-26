#!/bin/bash
# Double-click in Finder. Measures the scene scorer on the 114 test passages
# (Tools/atmosphere/eval/cases.jsonl, see "Scoring accuracy" in Docs/Atmosphere.md)
# twice through your Claude plan: Opus 5.6 at low effort, then at medium effort.
# It costs plan usage only (no API key), about two to three dollars' worth at list
# prices for each run, and takes about ten minutes in all.
#
# The reports go to "~/Storyteller Lofi/logs/scorer-test-<time>/" (low.txt and
# medium.txt, with the answers beside them), where Claude reads them.
ROOT="$HOME/Storyteller Lofi"
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$HOME/.claude/local"

finish() {
  echo
  read -r -p "$1 Press Return to close this window. " _
  exit "${2:-0}"
}

TOOLS=""
HERE="$(cd "$(dirname "$0")" && pwd)"
for candidate in "$HERE/../../../.." "$ROOT/scoring-tools"; do
  if [ -d "$candidate/.git" ] && [ -d "$candidate/libraries/LofiScoreKit" ]; then
    TOOLS="$(cd "$candidate" && pwd)"
    break
  fi
done
[ -n "$TOOLS" ] || finish "The tools are missing: double-click install-automatic-scoring.command first." 1
command -v claude > /dev/null || finish "Claude Code isn't installed in Terminal. Install it, run 'claude' once and sign in, then double-click this again." 1

echo "Updating the tools in $TOOLS..."
git -C "$TOOLS" pull --ff-only --quiet || echo "(could not update; using the tools as they are)"
KIT="$TOOLS/libraries/LofiScoreKit"
OUT="$ROOT/logs/scorer-test-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"
cd "$KIT" || finish "No LofiScoreKit in $TOOLS." 1
echo "Building the scorer..."
swift build -c release --product lofi-atmosphere > "$OUT/build.log" 2>&1 || finish "The build failed: see $OUT/build.log" 1

for effort in low medium; do
  echo "Scoring the 114 passages with Opus 5.6 at $effort effort..."
  LOFI_CLAUDE_VIA=plan caffeinate -i .build/release/lofi-atmosphere eval Tools/atmosphere/eval/cases.jsonl \
    --model claude-opus-5-6 --effort "$effort" --concurrency 4 \
    --out "$OUT/$effort.jsonl" --verbose > "$OUT/$effort.txt" 2>&1
  echo "  done (exit $?): $(grep -m1 -iE 'pass' "$OUT/$effort.txt")"
done
echo "done" > "$OUT/finished.txt"
finish "Both runs are done; the reports are in $OUT."
