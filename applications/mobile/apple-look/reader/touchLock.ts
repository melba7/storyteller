// LOFI-FORK: the lock that makes the reader's screen deaf to touches (Mo's wish, see FORK.md).
// Pure, so it is tested without a phone.
import { BUTTON } from "@/apple-look/look"

import { EDGE, type ReaderPlace, STRIP_GAP, STRIP_STEP } from "./readerPlace"

/** Back, Contents, the reading settings, the bookmark and "…": four buttons under Back in the strip. */
const UNDER_BACK = 4

/**
 * Off it is a quiet open lock in glass, like the other buttons. On it is a closed lock, filled with
 * the accent, and in the row on top it also says "Locked": one glance tells which.
 */
export function lockFace(locked: boolean): {
  /** The SF Symbol; TouchLock.tsx has a drawn lock for where there are none. */
  symbol: "lock.fill" | "lock.open"
  label: string
  words: string | null
  filled: boolean
} {
  return locked
    ? {
        symbol: "lock.fill",
        label: "Unlock the screen",
        words: "Locked",
        filled: true,
      }
    : {
        symbol: "lock.open",
        label: "Lock the screen",
        words: null,
        filled: false,
      }
}

/**
 * Where the lock stands. It stays there while the other buttons come and go: in the row on top just
 * right of Back, or in the strip under the other buttons.
 */
export function lockSpot(
  bar: ReaderPlace["bar"],
): { top: number; left: number } | { top: number; right: number } {
  if (bar.kind === "row")
    return { top: bar.top, left: bar.left + BUTTON.height + BUTTON.between }
  const top =
    bar.top + BUTTON.height + STRIP_GAP + UNDER_BACK * STRIP_STEP + STRIP_GAP
  return bar.side === "left" ? { top, left: EDGE } : { top, right: EDGE }
}
