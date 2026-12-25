// LOFI-FORK: the one column of the settings pages (see docs/POLISH-DESIGN.md, FORK.md).
import { type Room } from "@/apple-look/foldRules"
import { type PageFrame, pageFrame } from "@/modules/podcasts/pageFrame"

/** The most a column of settings measures across. A row's value would stand too far from its words. */
export const COLUMN_MAX = 640

/** iOS keeps this free beside a sheet's title and its buttons, so the groups begin there too. */
export const SHEET_SIDE = 16

/** What the column keeps free at each side: the page's own sides, and the same more on a wide page. */
export function columnSides({ left, right, width }: PageFrame) {
  const beside = Math.max(0, Math.round((width - COLUMN_MAX) / 2))
  return { paddingLeft: left + beside, paddingRight: right + beside }
}

/** The same in a sheet, whose size and strip `room` is. */
export function sheetColumn(room: Room) {
  return columnSides(pageFrame({ ...room, side: SHEET_SIDE }))
}

/**
 * How much nearer the first thing of a sheet stands to the bar than one group to the next. A page
 * begins 8 under its bar: with a group (28), with a group's title (36) or with something else that
 * brings a group's distance.
 */
export const FIRST_UP = 20
