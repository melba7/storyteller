#!/bin/bash
# Not double-clicked: the launchd job "com.storyteller-lofi.podcast-nightly-teaching" runs it every
# night at 3:30 (Install nightly teaching.command sets that up). It teaches the phone again from
# what was marked that day, by running teach-finish.sh: backup, snap, habits, model, cues, library,
# sounds, meaning, joints, score, settings and the copy to the phone's folders. It makes no call to
# Claude and costs nothing: the marking is done by the other jobs, this only learns from the marks.
# When the score fails, teach-finish.sh makes no new settings from the old scorecard and says so.
# A night with no episode marked since the last lesson that reached the phone (nightly-learned in
# the teaching folder has its time) gives no lesson: there is nothing to learn, and the phone would
# get the same models once more. Mo turned the marking off on 2026-12-26, so that is every night
# until episodes are marked again.
# Then it frees the disk, as Mo chose on 2026-12-22 ("Clear it now and every night"): teach_free.py
# deletes the audio of episodes whose transcript, marks and sound bank are saved (never the shelf's,
# the exam's or the read-ahead's, and only after a checked backup of the marks), and old_builds.py
# deletes the builds of the app past the newest two. Both decide by themselves what may go, so they
# also run when a step of the teaching failed.
# One run at a time is enforced by the tools' lock on the teaching folder, the same one episode
# preparing holds. Episode preparing starts every 20 minutes and often still works at 3:30, so when
# another run holds the lock this waits for it: it looks every 60 seconds, 45 times at most. When
# the lock never comes free it says so in one line and ends with exit 0, and the next night tries
# again. Otherwise it exits with the code of teach-finish.sh (0 when the results reached the
# phone's folders).
# What it prints goes to ~/Storyteller Lofi/logs/podcast-nightly-teaching.log (from launchd) and
# to ~/Storyteller Lofi/logs/podcast-teaching.log. For the tests, TEACH_TOOLS and TEACH_FOLDER can
# be set (see teach-finish.sh), and TEACH_NIGHTLY_WAIT_SECONDS and TEACH_NIGHTLY_WAIT_TRIES change
# the waiting. The Mac's bash is 3.2: plain variables only.
HERE="$(cd "$(dirname "$0")" && pwd)"
TOOLS="${TEACH_TOOLS:-$HERE}"
FOLDER="${TEACH_FOLDER:-$HOME/Storyteller Lofi/PodcastTeaching}"
LOG_FOLDER="$HOME/Storyteller Lofi/logs"
LOG="$LOG_FOLDER/podcast-teaching.log"
WAIT_SECONDS="${TEACH_NIGHTLY_WAIT_SECONDS:-60}"
WAIT_TRIES="${TEACH_NIGHTLY_WAIT_TRIES:-45}"
export PATH="$PATH:/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin:$HOME/.local/bin"

mkdir -p "$LOG_FOLDER" || { echo "Could not make $LOG_FOLDER."; exit 1; }
command -v python3 > /dev/null || { echo "python3 is missing. Install Apple's command line tools: open Terminal and run xcode-select --install"; exit 1; }

say() { echo "$@" | tee -a "$LOG"; }

SKIPPED="Another teaching run is already working in the teaching folder, so tonight's teaching is skipped. It tries again tomorrow night."
say "=== $(date '+%Y-%m-%d %H:%M') nightly teaching ==="
# when_free COMMAND...: runs the command once no other run holds the lock, and gives its exit code,
# or 3 when the lock never came free. (The command takes the lock itself, so a run that starts
# between this question and the command's own lock stops it with exit 3, and that is waited for too.)
when_free() {
  local tries=0 code
  while :; do
    python3 -u "$TOOLS/teach_store.py" busy "$FOLDER" > /dev/null 2>&1
    if [ "$?" -ne 3 ]; then
      "$@"
      code="$?"
      [ "$code" -ne 3 ] && return "$code"
    fi
    tries=$((tries + 1))
    [ "$tries" -ge "$WAIT_TRIES" ] && return 3
    [ "$tries" -eq 1 ] && say "Another teaching run is working in the teaching folder. Waiting for it (a look every $WAIT_SECONDS seconds, $WAIT_TRIES at most)."
    sleep "$WAIT_SECONDS"
  done
}

free_audio() {
  python3 -u "$TOOLS/teach_free.py" --folder "$FOLDER" --delete --without-copies 2>&1 | tee -a "$LOG"
  return "${PIPESTATUS[0]}"
}

LEARNED="$FOLDER/nightly-learned"
if [ -f "$LEARNED" ] && [ -z "$(find "$FOLDER/labels" -name '*.json' -newer "$LEARNED" | head -1)" ]; then
  say "Nothing was marked since the last lesson, so there is nothing to learn tonight."
  CODE=0
else
  when_free /bin/bash "$HERE/teach-finish.sh"
  CODE="$?"
  [ "$CODE" -eq 0 ] && touch "$LEARNED"
fi
if [ "$CODE" -eq 3 ]; then
  say "$SKIPPED"
  CODE=0
else
  say "=== $(date '+%Y-%m-%d %H:%M') freeing disk space ==="
  when_free free_audio
  [ "$?" -eq 3 ] && say "Another run still has the teaching folder. The audio is freed another night."
fi
python3 -u "$TOOLS/old_builds.py" --delete 2>&1 | tee -a "$LOG"
exit "$CODE"
