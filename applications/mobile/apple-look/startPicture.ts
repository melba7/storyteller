// LOFI-FORK: the start picture stays until the first page is on the screen (see FORK.md).
import { SplashScreen } from "expo-router"
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets"

/**
 * React Native hands a page to iOS only when the effects that follow it are done, and iOS lays it
 * out after that. Two frames of the main thread can come before the page is there, not three.
 */
const FRAMES = 3

let over = false
const waiting = new Set<() => void>()

function hide() {
  SplashScreen.hide()
  over = true
  for (const then of [...waiting]) then()
  waiting.clear()
}

/** Whether the first page is on the screen. */
export const startIsOver = () => over

/**
 * Calls `then` once the first page is on the screen, or now. The answer takes it back. See
 * AfterStart.tsx.
 */
export function afterStart(then: () => void): () => void {
  if (over) then()
  else waiting.add(then)
  return () => {
    waiting.delete(then)
  }
}

/**
 * Called in an effect, as soon as the first page (or the failure) is there for React. A picture that
 * went at once left an empty page behind for half a second, at every start.
 */
export function leaveStartPicture() {
  scheduleOnUI(() => {
    "worklet"
    let left = FRAMES
    const next = () => {
      left -= 1
      if (left > 0) requestAnimationFrame(next)
      else scheduleOnRN(hide)
    }
    requestAnimationFrame(next)
  })
}
