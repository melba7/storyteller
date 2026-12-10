// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake"
import { useEffect } from "react"

/**
 * Keeps the screen from locking while `active` is true and the screen using this is mounted.
 * The tag is the screen's own, so another screen's keep-awake is left alone. A phone that
 * cannot keep the screen on just lets it lock.
 */
export function useKeepAwakeWhile(active: boolean, tag: string) {
  useEffect(() => {
    if (!active) return
    activateKeepAwakeAsync(tag).catch(() => {})
    return () => {
      deactivateKeepAwake(tag).catch(() => {})
    }
  }, [active, tag])
}
