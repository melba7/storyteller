// LOFI-FORK: where the Books | Podcasts switch stands (see docs/POLISH-DESIGN.md, FORK.md).
import { WIDE_FROM } from "@/modules/podcasts/pageFrame"

import { fieldUnderTitle } from "./sheetFrame"

/** How wide the switch is in the title's row. */
const IN_ROW = 240
/** Its middle is the title's: the title's line ends 24 over where the page begins, 21 high. */
const OVER_PAGE = 24 + 21 / 2 + 44 / 2
/** The account button at the row's end, with the room before it. */
const ACCOUNT = 44 + 12

/**
 * Where the switch stands in the title's row, or null where it has a row of its own under it. A
 * wide window has room for both beside each other, so its page begins a row higher: always at the
 * same place, at the end of the left half of the open phone and before the account button on a phone
 * on its side. Without a strip, iOS draws the title and its row is full.
 */
export function switchPlace({
  width,
  height,
  fold,
  left,
  right,
  strip,
  search = false,
}: {
  width: number
  height: number
  /** Where the fold stands across the page, or the end of the left half; null without one. */
  fold: number | null
  /** The page's sides. */
  left: number
  right: number
  /** The bars' buttons stand in a strip at the side. */
  strip: boolean
  /** The page has iOS's search field. */
  search?: boolean
}): { left: number; top: number; width: number } | null {
  if (!strip) return null
  if (fold !== null) {
    return { left: fold - left - IN_ROW, top: -OVER_PAGE, width: IN_ROW }
  }
  if (width < WIDE_FROM || (search && fieldUnderTitle({ width, height }))) {
    return null
  }
  return {
    left: width - right - ACCOUNT - IN_ROW,
    top: -OVER_PAGE,
    width: IN_ROW,
  }
}
