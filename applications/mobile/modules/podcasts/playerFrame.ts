// LOFI-FORK: the podcasts section's screens (see FORK.md).
//
// Small sizes that depend on the room and on the text size, and the turns every window may take.
// How the player itself is laid out is in apple-look/player/playerPlan.ts.

import { ORDER_ROW, orderTitleLines } from "./episodeRowSize"

/** How much rows that can be dragged grow with the text: up to 1.5 times. */
function wordScale(fontScale: number): number {
  return Math.min(1.5, Math.max(1, fontScale))
}

/** The text size that the sizes of the rows are written for: one step larger, as on Mo's phone. */
const WRITTEN_FOR = 1.118

/** A drag row's height for the text size: it grows with larger text, up to 1.5 times iOS's. */
export function rowHeightFor(base: number, fontScale: number): number {
  return Math.ceil(base * Math.max(1, wordScale(fontScale) / WRITTEN_FOR))
}

/** What the second line of a title takes, at 1.5 times iOS's normal size. */
const SECOND_LINE = 31

/** The height of a row in an order (see `orderTitleLines`). */
export function orderRowHeight(fontScale: number): number {
  const second = orderTitleLines(fontScale) === 2 ? SECOND_LINE : 0
  return rowHeightFor(ORDER_ROW.height, fontScale) + second
}

/** Every orientation, for the modals: React Native's Modal allows only portrait on iOS without it. */
export const ALL_ORIENTATIONS: (
  | "portrait"
  | "portrait-upside-down"
  | "landscape"
  | "landscape-left"
  | "landscape-right"
)[] = [
  "portrait",
  "portrait-upside-down",
  "landscape",
  "landscape-left",
  "landscape-right",
]
