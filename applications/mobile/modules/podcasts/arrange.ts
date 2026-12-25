// LOFI-FORK: the podcasts section's arrange rules (see FORK.md).
//
// Pure maths for arranging shows and episodes by hand: moving one in a list, and which place a
// dragged row is over. Nothing here draws anything.

function clamp(index: number, length: number): number {
  return Math.max(0, Math.min(length - 1, index))
}

/** A new list with the item at `from` moved to `to`. Indexes outside the list are clamped. */
export function moveShow(ids: string[], from: number, to: number): string[] {
  if (ids.length === 0) return []
  const next = [...ids]
  const [moved] = next.splice(clamp(from, ids.length), 1)
  next.splice(clamp(to, ids.length), 0, moved as string)
  return next
}

/** Whether two lists name the same rows in the same order. */
export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/**
 * The place a row that started at `start` is over after dragging it `translation` points. `heights`
 * are those of the rows as they stood before: a row is passed by going over half of it.
 */
export function dropPlace(
  start: number,
  translation: number,
  heights: readonly number[],
): number {
  "worklet"
  const by = translation < 0 ? -1 : 1
  let index = start
  let passed = 0
  for (;;) {
    const next = heights[index + by]
    if (next === undefined || Math.abs(translation) <= passed + next / 2) break
    passed += next
    index += by
  }
  return index
}

/**
 * How far each row stands from its own place while the row at `from` is over the place `to`: the
 * ones it went past give way by its height, and it goes as far as those are high together.
 */
export function rowShifts(
  from: number,
  to: number,
  heights: readonly number[],
): number[] {
  "worklet"
  const own = heights[from] ?? 0
  let passed = 0
  const shifts = heights.map((height, index) => {
    if (index > from && index <= to) {
      passed += height
      return -own
    }
    if (index < from && index >= to) {
      passed -= height
      return own
    }
    return 0
  })
  if (from in shifts) shifts[from] = passed
  return shifts
}

/** The rows of a list as they stood when a finger took the one at `from`. */
export interface DragStart {
  /** Which touch this belongs to. */
  turn: number
  from: number
  ids: string[]
  heights: number[]
  /** The offset with which each row stood at its place (see podcasts/useDragOrder.ts). */
  rests: number[]
}

/** The place that the taken row is over when its offset is `offset`. */
export function placeAt(start: DragStart, offset: number): number {
  "worklet"
  const rest = start.rests[start.from] ?? 0
  return dropPlace(start.from, offset - rest, start.heights)
}

/** Each row's offset when the taken one is at the place `to`. */
export function offsetsAt(
  start: DragStart,
  to: number,
): Record<string, number> {
  "worklet"
  const shifts = rowShifts(start.from, to, start.heights)
  const offsets: Record<string, number> = {}
  start.ids.forEach((id, index) => {
    offsets[id] = (start.rests[index] ?? 0) + (shifts[index] ?? 0)
  })
  return offsets
}

/**
 * The list as it is `now`, with the row `id` where it was let go in the list `dropped`: behind the
 * row before it there, or before the next one when it is the first. So a row that came or left while
 * the finger was down is neither lost nor back again.
 */
export function dropInto(
  now: readonly string[],
  dropped: readonly string[],
  id: string,
): string[] {
  const others = now.filter((one) => one !== id)
  if (others.length === now.length) return others
  const at = dropped.indexOf(id)
  const known = (one: string) => others.includes(one)
  const before = dropped.slice(0, at).reverse().find(known)
  const after = dropped.slice(at + 1).find(known)
  if (before !== undefined) others.splice(others.indexOf(before) + 1, 0, id)
  else others.splice(after === undefined ? 0 : others.indexOf(after), 0, id)
  return others
}
