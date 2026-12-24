// LOFI-FORK: whether an iPhone Duo is open, for the reader (lib/pose.ts, see FORK.md).
//
// The hinge says that the phone opens or closes 0.1 to 0.7 seconds before the window has its new
// size, so the reader can have its buttons and iOS's clock in the right place when the new screen
// lights up. But a word of the hinge can go missing: once the clock stayed over the reader's
// buttons after the phone was closed. So the hinge counts for two seconds, then the window does.
import { type Hinge, addHingeListener, getHinge } from "expo-hinge"

/**
 * What the hinge said in the last two seconds, "settled" when it said nothing new, and "none" on a
 * device without one.
 */
export type HingeWord = "open" | "closed" | "settled" | "none"

const WORD_COUNTS_MS = 2000

/**
 * The shorter side of an open iPhone Duo's window is 669 pt and a closed one's 466. The widest
 * other iPhone has 440.
 */
const OPEN_FROM = 600

const isOpen = (hinge: Hinge | null) =>
  hinge?.status === "partiallyOpen" || hinge?.status === "fullyOpen"

export function restingWord(): HingeWord {
  return getHinge() === null ? "none" : "settled"
}

/**
 * Tells when the hinge goes from closed to open or back, and not for every degree between them.
 * Returns the way to stop.
 */
export function watchHinge(tell: (word: HingeWord) => void): () => void {
  // A page can draw before iOS has told the app of its hinge.
  tell(restingWord())
  let open = isOpen(getHinge())
  let timer: ReturnType<typeof setTimeout> | undefined
  const subscription = addHingeListener(({ hinge }) => {
    if (hinge === null || isOpen(hinge) === open) return
    open = !open
    tell(open ? "open" : "closed")
    clearTimeout(timer)
    timer = setTimeout(() => {
      tell("settled")
    }, WORD_COUNTS_MS)
  })
  return () => {
    subscription.remove()
    clearTimeout(timer)
  }
}

export function spansFold(
  window: { width: number; height: number },
  word: HingeWord,
): boolean {
  if (word === "none") return false
  if (word === "settled")
    return Math.min(window.width, window.height) >= OPEN_FROM
  return word === "open"
}
