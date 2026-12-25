// LOFI-FORK: where the cover, the buttons, the words and the facts of a book's page stand (see
// docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type Room, sideOf, standingFold } from "@/apple-look/foldRules"
import { BUTTON, SPACE } from "@/apple-look/look"

import { type CoverKind } from "./bookSizes"

/** Between the buttons and the title where they stand over each other. */
export const OVER_TITLE = 18
/** Between the fold of the half folded phone and a button that would lie on it otherwise. */
const OFF_FOLD = 12

/**
 * Between the cover, which ends at `end`, and the buttons under it. While the phone is half folded
 * and upright, `fold` says how far down the fold lies: buttons that would lie on it begin under it.
 */
export function overButtons(end: number, fold: number | null): number {
  const gap = SPACE.gridRows
  const onFold =
    fold !== null &&
    end + gap < fold + OFF_FOLD &&
    end + gap + BUTTON.height > fold - OFF_FOLD
  return onFold ? fold + OFF_FOLD - end : gap
}

/**
 * On the open phone, from the glass's upper edge: the cover and its buttons stand in the middle of
 * what the mini player leaves, and the title's capitals begin on the line of the cover's edge. The
 * names under it can be touched there. Higher up iOS keeps every touch for its bar.
 */
export const BESIDE = { cover: 68, title: 62, underCover: 24 } as const

/** A square cover as high as a book's would look twice as large, so it has this part of the height. */
const SQUARE = 0.84

/**
 * How wide the cover at the top is. It has two fifths of the page's height, and beside the words on
 * the open phone nearly all that is over the white pill and the mini player.
 */
export function pageCover(
  room: { width: number; height: number },
  kind: CoverKind,
  beside: boolean,
): number {
  const most = beside ? room.height * 0.6 : Math.min(270, room.height * 0.4)
  const height = Math.max(150, Math.floor(most / 3) * 3)
  return kind === "text"
    ? (height * 2) / 3
    : Math.min(room.width, Math.round(height * SQUARE))
}

/** From this width on the cover stands beside the words, also on a phone on its side. */
const BESIDE_FROM = 600
/** The cover and its buttons there: how wide they are at most and at least, and up to the words. */
export const COLUMN = { most: 248, least: 176, gap: 28 } as const
/** A cover this low is no cover any more. */
const LOWEST = 150

export interface WideTop {
  /** The cover's width. */
  cover: number
  /** What it stands in with its buttons under it: as wide as the cover, unless that is too small. */
  column: number
  /** How much room is left for the words. */
  words: number
}

/**
 * The cover beside the words, or null for a page that is too narrow for it and for the open phone,
 * where they have half of the page each. It goes by the width alone. The cover is as high as the
 * bars leave room for it and its buttons, so that nothing of them lies under the mini player when
 * the page opens. `bars` says where the cover starts, and what is taken at the lower edge.
 */
export function wideTop(
  room: Room,
  bars: { top: number; under: number },
  kind: CoverKind,
): WideTop | null {
  if (room.width < BESIDE_FROM || standingFold(room) !== null) return null
  const buttons = SPACE.gridRows + BUTTON.height
  const free = room.height - bars.top - bars.under - SPACE.insideCard - buttons
  const most = Math.min((COLUMN.most * 3) / 2, Math.max(LOWEST, free))
  const height = 3 * Math.floor(most / 3)
  const cover =
    kind === "text"
      ? (height * 2) / 3
      : Math.min(COLUMN.most, Math.round(height * SQUARE))
  const column = Math.max(COLUMN.least, cover)
  const width = room.width - room.left - room.right - 2 * sideOf(room)
  return { cover, column, words: width - column - COLUMN.gap }
}

/** What a letter of the text is wide, with Bold Text and one step larger. */
const LETTER = 8.6
/** That step. */
const STEP = 1.118
/** The app's text grows no further than this (components/ui/text.tsx). */
const MOST = 2

/** A guess whether these words stand in one line of `width`, at iOS's text size `scale`. */
export function fitsOneLine(words: string, width: number, scale: number) {
  return (words.length * LETTER * Math.min(MOST, scale)) / STEP <= width
}

/** A guess whether a text needs more than `lines` lines of `width`, before it was laid out. */
export function mayBeLonger(words: string, width: number, lines: number) {
  return words.length > Math.floor((width / LETTER) * (lines - 0.15))
}

/** Between the facts under "Information", and a chevron with the air before it. */
export const INFO = { across: 16, down: 18, chevron: 12, before: 5 } as const

/**
 * How wide a fact under "Information" is. Three stand beside each other where each is one line. One
 * that needs more room, and one that can be many names (`whole`), has the row to itself.
 */
export function factWidth(
  fact: {
    label: string
    value: string
    links?: readonly unknown[] | undefined
    whole?: boolean | undefined
  },
  { width, scale }: { width: number; scale: number },
): number {
  const third = Math.floor((width - 2 * INFO.across) / 3)
  const words = fact.links ? third - INFO.chevron - INFO.before : third
  return !fact.whole &&
    fitsOneLine(fact.label, third, scale) &&
    fitsOneLine(fact.value, words, scale)
    ? third
    : width
}
