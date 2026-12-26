# Spec: Storyteller Lofi (the fork's own part)

## Goal

Play the sounds of each scene quietly under an audiobook's narration (rain, a
fire, the sea, a crowd, a quiet room) without spoiling anything. A Mac scores
each book ahead of time from what has already been narrated. The phone plays
that score under the narrator.

This spec covers only the fork's own work. Upstream Storyteller (server, web,
reader, sync) is taken as given. See `FORK.md`.

## Users

- **Mo**, the only user for v1: listens to Storyteller read-aloud books on an
  iPhone (through TestFlight) and scores books on a Mac. Mo also wants to listen
  to podcasts in the same app, with the ads skipped.

## Features

Already built (each has a pass/fail check):

- The user can turn the sounds on or off, and set their volume and "how much is
  going on", from the player's toolbar button. Check: the panel shows the
  current place and kind ("Running tap") while a scored book plays.
- The user can hear the current scene's sounds under the narrator, changing
  calmly when the scene changes. Check: Redwood Prologue at 2:27 plays running
  water, ch5 at 18:35 a train, and ch6 at 30:19 a crowd.
- The user can read with the narration stopped and still hear the sounds of the
  page on screen. Check: turning pages in a scored book changes the scene.
- The user can hear rare one-off sounds (a knock, thunder) and short pauses at
  big scene changes, each switchable in Settings. Check: the toggles exist and
  take effect.
- The user can import the sounds folder from iCloud in Settings, and it resumes
  if interrupted. Check: Settings shows the count of imported sounds.
- The import keeps going after the user closes the app: iCloud downloads every
  file at once, and iOS lets the app finish copying in the background. Check: an
  import left with the app closed has moved on when the app opens again.
- The user can drop a book into `~/Storyteller Lofi/Books` (or list it in
  `Books/wanted.txt`), and the Mac scores it and puts the score in the book on
  the server. Check: `tracks/<book>.score.json` appears and the phone finds it.
- The user can see the sound credits. Check: "Sound credits" opens CREDITS.md.

v1, still to do:

- The user can run a sound check from the sounds panel: it plays about 6 spots
  already heard (no spoilers), or from the book's opening (the first chapter
  with sounds, or about the first 5 minutes) when the user is not far in, for 20
  s each and asks how each sounded. The answers can be shared as text. Check: on
  TestFlight it plays every spot, returns the narration to where it was, and
  "Share results" copies the answers.
- The user can clearly hear the sounds while the narrator talks, at default
  settings. Check: Mo hears the three Redwood test spots without touching the
  sliders.
- The user hears no bad recordings (drips for running water, room noise, sounds
  that come and go). Check: the fetch's reject list holds every recording Mo
  flags, and the app skips them.
- The user can listen to "The Strength of the Few" with its sounds. Check: its
  score exists on the server and plays on the phone.
- The user hears the right place most of the time. Check: the scorer's eval
  score on `Tools/atmosphere/eval/cases.jsonl` is recorded and does not drop.

Podcasts, planned (Mo's ask, approved 2026-11-16; design in
`docs/PODCASTS-PLAN.md`):

- The user can open Podcasts from a side menu on the Books screen, add a show by
  searching Apple's podcast directory or pasting an RSS link, and see its
  episodes. Check: a show added both ways lists its episodes.
- The user can explore Apple's top podcasts, overall and by category, get
  suggestions from the categories of the shows they follow, look at a show
  before following it, and search episodes in their own shows (offline) and
  across all podcasts. Check: no suggestion is a show already followed, and an
  episode is found by a word in its notes.
- The Podcasts section looks and works like Pocket Casts (Mo's ask, 2026-11-17):
  its tab bar, artwork grid, player and mini player, and its features (per-show
  settings, playlists, sleep timer, chapters, bookmarks, effects, stats, themes
  and more), rebuilt here with nothing copied. Check: each step in
  `docs/PLAN.md` (P1c, P5a to P5o) works on the phone.
- The user can play an episode with speed, skip buttons and the lock screen, and
  a book and a podcast never play at the same time. Check: switching between
  them on the phone plays only one.
- The user can add a show from an Apple Podcasts share link, and the shows they
  follow in Apple Podcasts appear in Storyteller by themselves (one way, through
  the Mac), with episodes finished there marked as played. Check: a show
  followed in Apple Podcasts appears within the hour.
- The user can download episodes (also with the app closed) and keep an Up Next
  list that carries on with the screen locked. Check: a downloaded episode plays
  in airplane mode, and the next one starts by itself.
- An episode the user plays is saved whole as it plays, then the next two in Up
  Next download one at a time, on mobile data too unless "Download only on
  Wi-Fi" is on, and not in Low Data Mode (Mo's ask, 2026-12-10: he presses Play
  as he leaves for the subway). Check: on mobile data, press Play and lock the
  phone; a few minutes later Downloads shows the three finished, in that order.
- The phone transcribes each downloaded episode and finds its ads, with nothing
  sent off the phone and no paid service. Check: the episode shows "N ads found"
  and an "Ads found" list.
- The user can follow an episode's transcript in the player, like a book's
  read-along: it scrolls with the audio, highlights the line playing now, and
  plays from a line when tapped (Mo's ask, 2026-11-17). The feed's own
  transcript is used when there is one, else the phone's. Check: the transcript
  follows a playing episode and a tap plays from that line. Since 2026-12-10 it
  opens over the whole screen, folded and open on the iPhone Duo, upright and
  turned, with Close and play controls (Mo's ask). Check: open it, turn the
  phone and unfold it, and it keeps following.
- The user can search the words spoken in the episodes on the phone and play
  from the line found, and an episode's description shows the show's support
  links and its hosts and guests when the feed has them (Mo's ask, 2026-11-17).
  Check: a phrase from a downloaded episode is found and plays from there; a
  Podcasting 2.0 feed shows its people and support link.
- The player skips those ads by itself, shows "Skipped ad" with Undo, and can be
  turned off per show. The hosts' own plugs (Patreon, merch) are skipped too,
  under their own switch. Check: on 3 episodes Mo picks, most ads (4 in 5) are
  skipped and at most one skip cuts the show.
- The phone skips ads alone, whether or not Apple Intelligence can be asked and
  whether or not the Mac is on (Mo's rule, 2026-11-22). There are four sorts,
  each with its own switch: sponsor ads, the hosts' own plugs, promos for the
  show's or network's other things, and intros and credits (off until turned
  on). Check: with Apple Intelligence off, a downloaded episode still shows its
  ads and skips them.
- The Mac teaches the phone from Mo's own shows: it gathers episodes, Claude
  marks the ads (after Mo's OK), and it makes a small model, a library of known
  ads, each show's start habits and sound prints, which reach the phone through
  the linked iCloud folder. A scorecard on episodes the model never saw says how
  many ads are caught and how much show is cut. Check: "Score the ad skipping"
  prints the scorecard, and the phone's results page says what the Mac taught.
- The player has a Skip ad button for an ad that was missed. What the listener
  skips, takes back and marks as missed goes back to the Mac, which gathers
  those episodes first. An "Ad skipping results" page shows the tally per show.
  Check: a tap on Skip ad jumps ahead, and the next "Teach the phone again"
  lists that episode.
- The skip-forward button knows about ads (Mo's ask, 2026-11-26): a tap while an
  ad plays leaves the whole ad, not only the button's seconds, and a tap inside
  a stretch the phone was not sure about (a question, a weak guess it keeps to
  itself, or a short hole between two ads) leaves that whole stretch and counts
  it as an ad. Check: in an episode with an ad that was not skipped, one tap on
  skip forward lands at the end of the ad.
- The Mac also learns the lines that open each show's ad breaks, and the phone
  uses them to start a skip on the break's first line and to skip a short
  unrecognised piece between two ads. Check: the scorecard's rows "Plus opening
  lines" and "Plus filled holes".
- The Mac prepares new episodes and the phone plays the Mac's copy (Mo's pick,
  2026-11-27: "All new episodes, all shows"). Every hour the Mac looks at every
  followed show, downloads each new episode twice, writes it down, has Claude
  mark the ads, and puts that very file with the ads' times into the linked
  iCloud folder, under a weekly limit of $35 of Claude usage and 10 GB of iCloud
  space. The phone takes that file in place of its own download for the episodes
  it expects to play next and skips by the Mac's times. An episode with no
  prepared copy plays and is skipped as before. Check: an episode the Mac
  prepared says "Your Mac's marks" and its ads are skipped at the marked times,
  and with the Mac off a new episode still plays and skips as before. Off since
  2026-12-26 (Mo's pick: "Nothing, turn it off"): the phone finds the ads by
  itself.

- Listening holds up underground and on the locked screen (Mo's pick,
  2026-12-11, from the design review). With no signal, Up Next plays the next
  episode that is on the phone and keeps the others queued; if a dead signal
  lets an episode start that cannot play, it goes back to the top and the next
  one on the phone plays. Home and Up Next say what is saved ("3 episodes ready,
  one in the player · 1 h 52 min"), "Fill for My Ride" saves Up Next up to the
  ride length chosen in Profile, and with no connection Home shows what is on
  the phone. A small cover is kept with each download for the lock screen. The
  player's ad notes share one fixed slot and the title takes two lines. "Skip
  ad", "Undo ad skip", "Bookmark this spot" and "Play or pause" are App
  Shortcuts that run without opening the app. The lock screen names the chapter,
  and an episode with no chapters gets chapters made by the phone from its
  transcript, marked as such. Check: in airplane mode the episode after the
  playing one is one that is downloaded and the lock screen shows its cover; the
  Shortcuts app lists the four actions; an episode without chapters shows "Made
  by your phone" chapters after its ads are found.

Nine more, for both sections (Mo's pick, 2026-12-22: "Add all those features"):

- The user can swipe an episode's row to the right for Play Next and to the left
  for Played (or Unplayed). An episode marked as played leaves Up Next. Check: a
  short swipe shows the button, a long one does it.
- After an ad was skipped with the phone locked, a quiet notification says
  "Skipped ad" with its length and has an Undo button, and the lock screen's
  card says it for ten seconds. A switch in the ad settings turns the
  notification off. Check: play an episode with a found ad, lock the phone, and
  Undo takes it back to the ad's start.
- The user can search a book for words they remember, from the contents sheet,
  and jump there in the text and the audio. What comes after their place is
  hidden until they ask. Check: a few words from a sentence heard yesterday lead
  to it.
- When a book is opened after three days or more, the app offers "Previously", a
  short recap of the last quarter of an hour up to the user's place, told on the
  phone from words before that place only. It is always in the contents sheet
  too. Check: the recap says nothing that comes later, and with Apple
  Intelligence off the page says why there is none.
- A Home Screen widget shows the last book and the last episode, and a tap plays
  on. What cannot be played on (a removed book, an unfollowed show, an episode
  heard to its end) leaves it. Check: a tap on each plays it from its place,
  also when the app was closed.
- "Time left" of an episode is the time it takes at the user's speed. Check: at
  1.5x an episode with 30 minutes to go says 20 minutes.
- A podcast bookmark keeps the words that were said there. Check: the words show
  under a bookmark, and still do after the download is deleted.
- A shake of the phone adds five minutes to the sleep timer, also just after it
  ran out. Check: on the phone, with the screen locked, a shake buzzes and the
  timer is five minutes longer.
- Settings shows the time listened to books, in all, by day and by book, and
  what a faster speed saved. Check: half an hour with the screen locked adds
  half an hour.

## Out of scope (v1)

- Changing upstream code beyond the registered touch points (6 today; the
  podcasts plan adds one, on the Books screen).
- The shelved lofi music (`shelved/lofi-music/`).
- Publishing to the App Store or sharing builds with others.
- Android.
- Paid ad detection on the phone (Claude Haiku) and Apple's cloud model. Any
  step that needs the Mac or the network when Play is pressed.
- Scoring the whole server library (only chosen books).

## Assumptions

- The phone gets builds through TestFlight; the iPhone can't use Developer Mode.
- Scoring uses Claude through Mo's plan on the Mac (Opus).
- Marking the ads of teaching episodes uses Claude through Mo's plan on the Mac,
  only after Mo's OK.
- Podcasts are in English, and Apple Intelligence is on on the iPhone 15 Pro
  (iOS 26 or later).
- Recordings come from Freesound (personal edition) and Wikimedia Commons
  (publish edition) and are never committed.

## Open questions

- Are the sound levels from PR #27/#28 loud enough on the phone? Mo hasn't
  confirmed this on a build since 11.1.
- What eval score counts as "good enough" for matching?
