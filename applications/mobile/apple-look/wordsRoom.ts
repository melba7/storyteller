// LOFI-FORK: the room that a heading's words were measured in (useWordsWidth.ts, see FORK.md).

export interface WordsRoom {
  /** The width of the row that the words stand in. */
  width: number
  /** How often that row has grown. The words are measured anew each time. */
  times: number
}

/**
 * What a new width of the row means for its words. A row that has grown is a new room. One that got
 * narrower is not: the words do that themselves once they have the width of their longest line.
 */
export function nextRoom(was: WordsRoom, width: number): WordsRoom {
  const now = Math.round(width)
  if (now === was.width) return was
  const grown = was.width > 0 && now > was.width
  return { width: now, times: grown ? was.times + 1 : was.times }
}
