// LOFI-FORK: a list stands at the same place on the next page (see docs/POLISH-DESIGN.md, FORK.md).

/** A list on a page that is open, also one that lies under the page in front. */
export interface PlacedList {
  /** Goes to `y` at once, without an animation. */
  goTo: (y: number) => void
}

/** Where a list stands. */
export interface ListPlace {
  /** How far its content is scrolled, in points. */
  y: number
  /** How much of the content was seen or lies above, from 0 to 1. */
  share: number
}

const places = new Map<string, ListPlace & { lists: Set<PlacedList> }>()

/** What a new list starts with, or null for its top. */
export function placeOf(key: string): ListPlace | null {
  const known = places.get(key)
  return known && known.y > 0 ? { y: known.y, share: known.share } : null
}

/**
 * Adds a list that shows what `key` names, and gives back what takes it out again. With the last one
 * the place is forgotten: the next time the list starts at its top.
 */
export function addList(key: string, list: PlacedList): () => void {
  const known = places.get(key) ?? { y: 0, share: 0, lists: new Set() }
  places.set(key, known)
  known.lists.add(list)
  return () => {
    known.lists.delete(list)
    if (known.lists.size === 0 && places.get(key) === known) places.delete(key)
  }
}

/** Notes where the list in front stands. */
export function keepPlace(key: string, { y, share }: ListPlace) {
  const known = places.get(key)
  if (!known) return
  known.y = y
  known.share = share
}

/** The other lists of `key` go where `front` stands, so that Back shows them there already. */
export function bringAlong(key: string, front: PlacedList) {
  const known = places.get(key)
  for (const list of known?.lists ?? []) {
    if (list !== front) list.goTo(known?.y ?? 0)
  }
}

/** How many rows of `count` a list has to draw at once so that nothing is missing at `place`. */
export function rowsUntil({ share }: ListPlace, count: number): number {
  // Rows are not all of one height, so a few more than the share says.
  return Math.min(count, Math.ceil(share * count * 1.2) + 4)
}
