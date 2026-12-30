// LOFI-FORK: what the reader's buttons open (see docs/POLISH-DESIGN.md, FORK.md).
import { router } from "expo-router"

import { leaveForBook } from "@/apple-look/goToSection"
import { getLastNavigationMenuTab } from "@/components/toolbarItems/navigation/navigationMenuSessionState"
import { pushOnce } from "@/modules/podcasts/routes"
import { type UUID } from "@/uuid"

export interface OpenBook {
  uuid: UUID
  format: "readaloud" | "ebook"
}

/** The chapters, bookmarks, highlights or the search, whichever was open last. */
export function openContents(
  book: OpenBook,
  page = getLastNavigationMenuTab(),
) {
  pushOnce(router, {
    pathname: `/navigation-menu/${page}`,
    params: { ...book, mode: "text" },
  })
}

/** "Ask anything" about the book up to the place, in the contents sheet without its tabs. */
export function openAsk(book: OpenBook) {
  pushOnce(router, {
    pathname: "/navigation-menu/ask",
    params: { ...book, mode: "text" },
  })
}

export function openReadingSettings({ uuid }: OpenBook) {
  pushOnce(router, { pathname: "/reading-settings", params: { uuid } })
}

/** The player comes up over the reader, which is there again when it closes. */
export function openPlayer(book: OpenBook) {
  pushOnce(router, { pathname: "/listen/[uuid]", params: { ...book } })
}

/** The book's page, in the tab the reader was opened from. */
export function goToBook({ uuid }: OpenBook) {
  leaveForBook(router, uuid)
}

/** To where the book was opened from. A link opens the reader with nothing behind it. */
export function leaveReader() {
  if (router.canGoBack()) router.back()
  else router.replace("/")
}
