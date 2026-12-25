// LOFI-FORK: whether the reader or the player's page of a book is open (see FORK.md).
import { useEffect } from "react"

const open = { reader: 0, player: 0 }

function usePage(page: keyof typeof open) {
  useEffect(() => {
    open[page] += 1
    return () => {
      open[page] -= 1
    }
  }, [page])
}

/** Called by the player's page. */
export function useBookPlayerPage() {
  usePage("player")
}

/** Called by the reader's page. */
export function useReaderPage() {
  usePage("reader")
}

/** The player's page is open. One of its sheets, as the speed or the chapters, may lie over it. */
export function bookPlayerIsUp(): boolean {
  return open.player > 0
}

/** The reader or the player is open. Each has a place where it says what is wrong with its book. */
export function bookPageIsUp(): boolean {
  return open.player > 0 || open.reader > 0
}
