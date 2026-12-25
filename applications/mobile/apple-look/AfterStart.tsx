// LOFI-FORK: what a start does not show comes after its first page (see FORK.md).
import { type ReactNode, startTransition, useEffect, useState } from "react"

import { afterStart, startIsOver } from "./startPicture"

/**
 * Goes around what is not on the screen when the app has started: what the first page has below its
 * newest episodes, and what a tab behind it holds. The start picture stays until iOS has laid out
 * everything that is drawn with the first page, so this follows a moment later. Once the app has
 * started, its children are drawn at once.
 */
export function AfterStart({ children }: { children: ReactNode }) {
  const [over, setOver] = useState(startIsOver)
  useEffect(
    () =>
      over ? undefined : afterStart(() => startTransition(() => setOver(true))),
    [over],
  )
  return over ? children : null
}
