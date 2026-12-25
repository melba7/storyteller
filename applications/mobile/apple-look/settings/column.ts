// LOFI-FORK: the one column of the settings pages (see docs/POLISH-DESIGN.md, FORK.md).
import { GUTTER, type PageFrame } from "@/modules/podcasts/pageFrame"

/** The most a column of settings measures across. A row's value would stand too far from its words. */
export const COLUMN_MAX = 640

/** What the column keeps free at each side: the page's own sides, and the same more on a wide page. */
export function columnSides({ left, right, width }: PageFrame) {
  const room = width - GUTTER * 2
  const beside = Math.max(0, Math.round((room - COLUMN_MAX) / 2))
  return { paddingLeft: left + beside, paddingRight: right + beside }
}
