// LOFI-FORK: whether the reader's page is open (see FORK.md).
import { useEffect } from "react"

let pages = 0

/** Called by the reader's page. */
export function useReaderPage() {
  useEffect(() => {
    pages += 1
    return () => {
      pages -= 1
    }
  }, [])
}

/** The reader is open. One of its sheets, as the contents, may lie over it. */
export function readerIsUp(): boolean {
  return pages > 0
}
