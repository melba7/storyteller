// LOFI-FORK: what can be done with a chapter in the player's list (see FORK.md). Pure, so it is
// tested without a phone.
import { type MenuItem, type MenuLayout } from "./episodeMenuModel"
import { type RowSwipeAction } from "./rowSwipe"

export const SKIP_CHAPTER = "skip"

const PLAY: MenuItem = { id: "play", title: "Play from Here", icon: "play" }

function menuWith(skip: MenuItem): {
  layout: MenuLayout
  swipe: RowSwipeAction
} {
  return {
    layout: { top: [], groups: [[PLAY, skip]] },
    swipe: { ...skip, side: "left" },
  }
}

const SKIPS = menuWith({
  id: SKIP_CHAPTER,
  title: "Skip This Chapter",
  icon: "forward.end",
})
const SKIPS_NOT = menuWith({
  id: SKIP_CHAPTER,
  title: "Don’t Skip This Chapter",
  icon: "arrow.uturn.backward",
})

/** The menu of a chapter's row when it is held, and its swipe to the left. */
export function chapterMenu(skipped: boolean) {
  return skipped ? SKIPS_NOT : SKIPS
}
