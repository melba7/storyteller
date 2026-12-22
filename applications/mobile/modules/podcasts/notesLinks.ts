// LOFI-FORK: the podcasts section's links in show notes (see FORK.md).
//
// The feed reader (FeedLinks.swift) keeps a link of an episode's notes as
// `[its words](https://address)`. The episode's page and the player's notes draw it as a link
// (splitNotes in episodeLook.ts); every other reader of the notes takes the words alone.

// The words may hold pairs of square brackets of their own: "[[1] The story](https://…)".
const NAMED = String.raw`\[((?:[^[\]\n]|\[[^[\]\n]*\])+)\]\((https?:\/\/[^\s()<>]+)\)`

const NAMED_LINK = new RegExp(NAMED, "g")

/** A link with its own words (groups 1 and 2: the words, the address), or a bare web address. */
export const NOTES_LINK = new RegExp(`${NAMED}|https?:\\/\\/[^\\s<>]+`, "g")

/** The notes with every link as its words only. */
export function withoutLinks(notes: string): string {
  // Most notes have none, and thousands of them are read for the search.
  return notes.includes("](http") ? notes.replace(NAMED_LINK, "$1") : notes
}
