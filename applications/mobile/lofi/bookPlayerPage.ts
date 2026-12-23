// LOFI-FORK: whether the player's page of a book is open (see FORK.md).
import { useEffect } from "react"

let pages = 0

/** Called by the player's page. */
export function useBookPlayerPage() {
  useEffect(() => {
    pages += 1
    return () => {
      pages -= 1
    }
  }, [])
}

/** The player's page is open. One of its sheets, as the speed or the chapters, may lie over it. */
export function bookPlayerIsUp(): boolean {
  return pages > 0
}
