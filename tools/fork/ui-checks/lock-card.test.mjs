import assert from "node:assert/strict"
import { test } from "node:test"

import { cardChanges } from "./lock-card.mjs"

// Three entries of a simulator's log, shortened: a podcast's card, an unrelated line, a book's card.
const LOG = `2026-12-22 06:22:29.150552-0500  localhost mediaremoted[83767]: [com.apple.amp.mediaremote:NowPlaying] Set: Storyteller (85230) setting nowPlayingItem to <<MRContentItem: 0x102310240> {
    identifier = "EF060F1F";
    metadata =     {
        "__title" = "The boat that did not come";
        artworkAvailable = 1;
        artworkIdentifier = fa27c05715c8eb68;
        elapsedTime = "00:00:01 (1.339854)";
        playbackRate = 0;
        title = "The boat that did not come";
        trackArtistName = "The empty mooring \\U00b7 The Harbour Log";
    };
}>
2026-12-22 06:22:29.150600-0500  localhost Storyteller[85230]: (UIKitCore) title = "not a card";
2026-12-22 06:22:54.761000-0500  localhost mediaremoted[83767]: [com.apple.amp.mediaremote:NowPlaying] Set: Storyteller (85230) setting nowPlayingItem to <<MRContentItem: 0x102310840> {
    metadata =     {
        albumName = "The Lamp at Gull Point";
        artworkAvailable = 0;
        elapsedTime = "00:00:00 (0.000000)";
        title = "The Lamp at Gull Point";
        trackArtistName = "Ada Winterbourne";
    };
}>
`

test("reads what the lock screen's card held from the simulator's log", () => {
  assert.deepEqual(cardChanges(LOG), [
    {
      at: "06:22:29",
      title: "The boat that did not come",
      by: "The empty mooring · The Harbour Log",
      cover: true,
      rate: "0",
      place: "00:00:01",
    },
    {
      at: "06:22:54",
      title: "The Lamp at Gull Point",
      by: "Ada Winterbourne",
      cover: false,
      rate: "not set",
      place: "00:00:00",
    },
  ])
})
