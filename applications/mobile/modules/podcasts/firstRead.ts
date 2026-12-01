// LOFI-FORK: the podcasts section's stores (see FORK.md).

/**
 * Where a store's first read from Swift stands, so a screen can tell "not read yet" from
 * "nothing there". The read runs once at a time; one that fails lets the next use try again,
 * and a store that was filled by an event of Swift's stays loaded. After a failed read the
 * screen stops waiting and draws the store as it is, so it is never left blank.
 */
export function createFirstRead() {
  let state: "idle" | "reading" | "done" = "idle"
  let failed = false
  return {
    /** True when the caller should start the first read now. */
    begin(): boolean {
      if (state !== "idle") return false
      state = "reading"
      return true
    },
    /** The store holds what Swift has. */
    succeed(): void {
      state = "done"
    },
    /** The first read failed: the next use starts it again (unless the store was filled). */
    fail(): void {
      if (state !== "reading") return
      state = "idle"
      failed = true
    },
    /** True when the screen has nothing to wait for: the read is done, or it failed. */
    loaded(): boolean {
      return state === "done" || failed
    },
  }
}
