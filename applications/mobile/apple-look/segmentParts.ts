// LOFI-FORK: how a row of words shares its room (see docs/POLISH-DESIGN.md, FORK.md). Pure, so it is
// tested without a phone.
import { BUTTON } from "./look"

/**
 * The capsule of a choice between a few words: how high it is, how far from its edge the chosen part
 * stands, and how wide it is at most. On a wide page two words need no more than the left half of the
 * open phone has, where it ends on one line with what stands under it.
 */
export const CHOICE = { height: BUTTON.touch, inset: 4, most: 403.5 } as const

/** Letters that are about half and one and a half times as wide as the others in iOS's font. */
const NARROW = "fIijlrt"
const BROAD = "MWmw"
/** The room beside a word, in letters. */
const BESIDE = 2.2

const lettersOf = (word: string) =>
  [...word].reduce((sum, letter) => {
    if (NARROW.includes(letter)) return sum + 0.5
    if (BROAD.includes(letter)) return sum + 1.5
    return sum + (letter === letter.toLowerCase() ? 1 : 1.2)
  }, 0)

/**
 * Where each word's part of the row begins and how wide it is, in percent. A long word has a wider
 * part than a short one, so that four words fit where four equal parts would cut the longest.
 */
export function partsByWords(
  words: readonly string[],
): { left: number; width: number }[] {
  const wide = words.map((word) => lettersOf(word) + BESIDE)
  const all = wide.reduce((sum, each) => sum + each, 0)
  let left = 0
  return wide.map((each) => {
    const part = { left, width: (100 * each) / all }
    left += part.width
    return part
  })
}
