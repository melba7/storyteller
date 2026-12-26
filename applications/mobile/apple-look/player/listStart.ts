// LOFI-FORK: where the chapters of both players begin (see docs/POLISH-DESIGN.md, FORK.md).

export interface RowPlace {
  y: number
  height: number
}

/**
 * How far a list is scrolled when it opens. It begins at its top while the row that plays is in
 * sight from there: `room` is what its first screen shows. Further down it begins with the row
 * before that one, so the row at the top is always whole. Null until the two are measured.
 */
export function listStart(
  rows: ReadonlyMap<number, RowPlace>,
  playing: number,
  room: number,
): number | null {
  const now = rows.get(playing)
  if (!now) return null
  if (now.y + now.height <= room) return 0
  return rows.get(playing - 1)?.y ?? null
}
