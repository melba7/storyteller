#!/usr/bin/env node
// What the card on the lock screen held, step by step. The simulator's lock screen shows no card, but
// the system's media service writes every change of it into the simulator's log, which Maestro
// saves beside a flow's results. Prints one line for each change.
//
//   node lock-card.mjs device-simulator.log

import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const value = (text, key) =>
  new RegExp(`\\b${key}"? = ("[^"]*"|[^;]*);`)
    .exec(text)?.[1]
    ?.replaceAll('"', "")

/** The card's changes in the log: what it named, whether it had a cover, its speed and its clock. */
export function cardChanges(log) {
  const entries = log.split(/\n(?=\d{4}-\d\d-\d\d )/)
  return entries
    .filter((entry) => entry.includes("setting nowPlayingItem to"))
    .map((entry) => ({
      at: entry.slice(11, 19),
      title: value(entry, "title") ?? "nothing",
      by: value(entry, "trackArtistName")?.replaceAll("\\U00b7", "·") ?? "",
      cover: value(entry, "artworkIdentifier") !== undefined,
      rate: value(entry, "playbackRate") ?? "not set",
      place: value(entry, "elapsedTime")?.replace(/ \(.*/, "") ?? "none",
    }))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  for (const card of cardChanges(readFileSync(process.argv[2], "utf8"))) {
    process.stdout.write(
      `${card.at}  ${card.title} (${card.by}), ${card.cover ? "with its cover" : "NO COVER"}, speed ${card.rate}, at ${card.place}\n`,
    )
  }
}
