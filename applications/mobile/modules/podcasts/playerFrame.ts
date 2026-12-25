// LOFI-FORK: the podcasts section's screens (see FORK.md).
//
// Small sizes that depend on the room and on the text size, and the turns every window may take.
// How the player itself is laid out is in apple-look/player/playerPlan.ts.

import { ORDER_ROW } from "./episodeRowSize"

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

/** The least height of a row in an order: that of one whose title has one line. */
export function orderRowHeight(fontScale: number): number {
  return rowHeightFor(ORDER_ROW.height, fontScale)
}

/** One line of a title in an order and the grey line under it: `queueTitle` and `caption`. */
const ONE_LINE = 20.57 + 17.88

/**
 * What such a row keeps free over its words, and under them again. It is the same for a title on one
 * line and on two, so the row's height follows its words.
 */
export function orderRowRoom(fontScale: number): number {
  const words = ONE_LINE * wordScale(fontScale)
  // Down to half a point, so that one line is never a hair higher than its row.
  return Math.floor(orderRowHeight(fontScale) - words) / 2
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
