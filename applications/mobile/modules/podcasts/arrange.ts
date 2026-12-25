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

/**
 * The place a row that started at `start` is over after dragging it `translation` points, and how
 * far that place is from the first one. `heights` are those of the rows as they stood before: a row
 * is passed by going over half of it.
 */
export function dropPlace(
  start: number,
  translation: number,
  heights: readonly number[],
): { index: number; moved: number } {
  const by = translation < 0 ? -1 : 1
  let index = start
  let moved = 0
  for (;;) {
    const next = heights[index + by]
    if (next === undefined || Math.abs(translation) <= moved + next / 2) break
    moved += next
    index += by
  }
  return { index, moved: moved * by }
}
