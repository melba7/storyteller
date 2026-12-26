// LOFI-FORK: where a page that has nothing says so, and the colours of its capsule (see
// docs/POLISH-DESIGN.md, FORK.md). Pure, so it is tested without a phone.
import { type Room, lyingFold, standingFold } from "./foldRules"
import { type Tone } from "./tone"

interface Capsule {
  fill: string
  ink: string
}

/** The mini player and the tab bar, over which a page's free room ends (podcasts/ListState.tsx). */
const BARS = 139

/** A page is at least this part of the open window wide. A sheet is 651 of 951. */
const PAGE_FROM = 0.8

/**
 * How much a message keeps free at its right so that no word of it lies on the fold of a half folded
 * phone: the whole right half. `width` is what the message has for itself, in the middle of what the
 * strip leaves. Half of the open phone and a sheet have no fold in them.
 */
export function offTheFold(room: Room, width: number): number {
  const fold = standingFold(room)
  if (fold === null || room.half || width < room.width * PAGE_FROM) return 0
  const end = (room.left + room.width - room.right + width) / 2
  return Math.max(0, end - fold)
}

/**
 * How high the room under the fold is on a phone that stands half folded, where a finger finds the
 * message's button. It is the lowest part of the page. `height` is what the message has for itself.
 * Null where it has only the lower half anyway, and in every other window.
 */
export function underTheFold(room: Room, height: number): number | null {
  const fold = lyingFold(room)
  return fold === null || height <= fold ? null : room.height - fold - BARS
}

/**
 * White on a page in a cover's colour, as that page's main pill. On the app's own pages it is quiet,
 * grey with purple words: a filled purple one is for what a page is there for. `player` is a player's
 * page, whose ink can be black, with the `capsule` of one that has no cover.
 */
export function capsuleColors(
  tone: Pick<Tone, "kind" | "page" | "pill" | "pillInk" | "card" | "accent">,
  player?: { ink: string; top: string; capsule?: Capsule },
): Capsule {
  if (player) return player.capsule ?? { fill: player.ink, ink: player.top }
  if (tone.kind === "cover") return { fill: "#ffffff", ink: tone.page }
  // Purple words can't be read on a sheet's small pills, whose own are white. On its groups they can.
  const fill = tone.pillInk === tone.accent ? tone.pill : tone.card
  return { fill, ink: tone.accent }
}
