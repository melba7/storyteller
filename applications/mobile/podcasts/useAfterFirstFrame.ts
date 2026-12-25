// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useEffect, useState } from "react"

/**
 * False while a page draws its first frame, and true a moment later. For what a page has below its
 * first screen, or what nobody can have touched yet, so that the page opens without waiting for it.
 */
export function useAfterFirstFrame(): boolean {
  const [after, setAfter] = useState(false)
  useEffect(() => {
    const idle = requestIdleCallback(() => setAfter(true), { timeout: 500 })
    return () => cancelIdleCallback(idle)
  }, [])
  return after
}
