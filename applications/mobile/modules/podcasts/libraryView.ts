// LOFI-FORK: the podcasts section's library view rules (see FORK.md).
//
// Pure functions for the Podcasts tab: how shows are ordered, what the unplayed badge
// says, and how the chosen layout and order are saved. Nothing here touches the database
// (db.ts does) or the screen.
import { type Room } from "@/apple-look/foldRules"
import { type GridFrame, type Reader, gridFrame } from "@/apple-look/tileRules"

import { type Show } from "./library"
import { pageFrame } from "./pageFrame"

export type LibraryLayout = "large" | "small" | "list"
export type LibraryOrder = "name" | "added" | "newest" | "own"
export type LibraryView = { layout: LibraryLayout; order: LibraryOrder }

export const DEFAULT_VIEW: LibraryView = { layout: "large", order: "name" }

const LAYOUTS: LibraryLayout[] = ["large", "small", "list"]
const ORDERS: LibraryOrder[] = ["name", "added", "newest", "own"]

/** What the database knows about a show's episodes, for ordering and for the badge. */
export type ShowActivity = {
  /** When the newest dated episode came out, or null when no episode has a date. */
  newestAt: number | null
  /** Whether that newest dated episode is played. */
  newestPlayed: boolean
  /** Unplayed episodes released at or after the show was followed. */
  unplayedSince: number
}

export type ActivityByShow = Record<string, ShowActivity>

// MARK: Ordering

function nameKey(show: Show): string {
  return show.title
    .trim()
    .toLowerCase()
    .replace(/^the\s+/, "")
}

function byName(a: Show, b: Show): number {
  const left = nameKey(a)
  const right = nameKey(b)
  return left < right ? -1 : left > right ? 1 : 0
}

/** Placed shows first by position, then the others oldest first (a new show goes last). */
function byOwn(a: Show, b: Show): number {
  if (a.ownPosition !== null && b.ownPosition !== null) {
    return a.ownPosition - b.ownPosition
  }
  if (a.ownPosition !== null) return -1
  if (b.ownPosition !== null) return 1
  return a.addedAt - b.addedAt
}

/**
 * A new list in the chosen order. By name ignores case and a leading "The ". By date
 * added and by newest episode put the newest first; shows with no dated episode go last.
 * "Your order" puts placed shows first, then the rest oldest first.
 * Shows that tie keep their given order, except that newest-episode ties go by name.
 */
export function sortShows(
  shows: Show[],
  order: LibraryOrder,
  activity: ActivityByShow,
): Show[] {
  const compare = (a: Show, b: Show): number => {
    if (order === "name") return byName(a, b)
    if (order === "added") return b.addedAt - a.addedAt
    if (order === "own") return byOwn(a, b)
    const left = activity[a.id]?.newestAt ?? null
    const right = activity[b.id]?.newestAt ?? null
    if (left === right) return byName(a, b)
    if (left === null) return 1
    if (right === null) return -1
    return right - left
  }
  return shows
    .map((show, index) => ({ show, index }))
    .sort((a, b) => compare(a.show, b.show) || a.index - b.index)
    .map(({ show }) => show)
}

// MARK: Unplayed episodes

/**
 * The unplayed episodes released since the show was followed, plus the newest episode when
 * it is unplayed and came out before that (so a show just followed shows 1). Episodes that
 * are partly heard still count as unplayed.
 */
export function badgeCount(
  activity: ShowActivity | undefined,
  addedAt: number,
): number {
  if (!activity) return 0
  const oldNewest =
    activity.newestAt !== null &&
    activity.newestAt < addedAt &&
    !activity.newestPlayed
  return activity.unplayedSince + (oldNewest ? 1 : 0)
}

/** The quiet line under a show: "12 unplayed", or who makes it when nothing waits. */
export function showLine(author: string | null, unplayed: number): string {
  return unplayed > 0 ? `${unplayed} unplayed` : (author ?? "")
}

/** The line of facts over the shows: "18 shows · 142 unplayed". */
export function showFacts(shows: number, unplayed: number): string {
  if (shows === 0) return ""
  const count = shows === 1 ? "1 show" : `${shows} shows`
  return unplayed > 0 ? `${count} · ${unplayed} unplayed` : count
}

/** The badge's text: empty at 0, the number up to 99, then "99+". */
export function badgeLabel(count: number): string {
  if (count <= 0) return ""
  return count > 99 ? "99+" : String(count)
}

// MARK: Saving the choice

export function serializeLibraryView(view: LibraryView): string {
  return JSON.stringify({ layout: view.layout, order: view.order })
}

/** Reads the saved choice. Anything unknown or broken falls back to large grid and name. */
export function parseLibraryView(saved: string | null): LibraryView {
  let value: unknown = null
  try {
    value = saved === null ? null : JSON.parse(saved)
  } catch {
    value = null
  }
  const record =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {}
  const layout = LAYOUTS.find((candidate) => candidate === record["layout"])
  const order = ORDERS.find((candidate) => candidate === record["order"])
  return {
    layout: layout ?? DEFAULT_VIEW.layout,
    order: order ?? DEFAULT_VIEW.order,
  }
}

// MARK: The links at the top of a Library

/** Between two capsules under each other. */
export const LINK_GAP = 12

/**
 * What a capsule needs for "Currently Reading" and a count of two digits at iOS's normal text size,
 * and for all that stands beside these words.
 */
const CAPSULE = { words: 162, beside: 108 } as const
/** The same for one that is drawn a size smaller (LibraryRow). */
const SMALL_CAPSULE = { words: 146, beside: 90 } as const
/** From this width on two capsules stand beside each other. */
const TWO = 230

const holdsWords = (
  { words, beside }: { words: number; beside: number },
  width: number,
  fontScale: number,
) => width >= beside + words * Math.max(1, fontScale)

/** How many links stand beside each other. `room` is how wide the content is. */
function linkColumns(room: number, gap: number, fontScale: number): number {
  const each = (count: number) => (room - gap * (count - 1)) / count
  if (holdsWords(SMALL_CAPSULE, each(3), fontScale)) return 3
  return each(2) >= TWO * Math.max(1, fontScale) ? 2 : 1
}

/** Whether these capsules are drawn a size smaller, so that the words of each stay on one line. */
export function smallLinks({ cell }: GridFrame, fontScale: number): boolean {
  return !holdsWords(CAPSULE, cell, fontScale)
}

/**
 * How a Library's links are laid out: plain rows in one column, or two or three columns of capsules
 * where all of them hold their words. Draw it as a grid (apple-look/GridRow.tsx). The capsules begin
 * and end where the covers of a grid of books do, so while the phone is half folded there are two,
 * one on each side of the fold.
 */
export function linkFrame(
  room: Room,
  fontScale: number,
  reader: Reader,
): GridFrame {
  const { left, right, width, gap } = pageFrame(room)
  const columns = linkColumns(width, gap, fontScale)
  const covers = gridFrame("books", room, reader)
  if (columns > 1 && covers.middle > covers.gap) {
    const half = covers.columns / 2
    const cell = half * covers.cell + (half - 1) * covers.gap
    return { ...covers, columns: 2, cell }
  }
  const cell = Math.floor((3 * (width - gap * (columns - 1))) / columns) / 3
  return { columns, cell, gap, middle: gap, left, right }
}
