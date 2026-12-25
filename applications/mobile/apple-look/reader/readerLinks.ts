// LOFI-FORK: what the reader's buttons open (see docs/POLISH-DESIGN.md, FORK.md).
import { router } from "expo-router"

import { getLastNavigationMenuTab } from "@/components/toolbarItems/navigation/navigationMenuSessionState"
import { pushOnce } from "@/modules/podcasts/routes"
import { type UUID } from "@/uuid"

import { bookHref } from "../bookRoutes"

export interface OpenBook {
  uuid: UUID
  format: "readaloud" | "ebook"
}

/** The chapters, bookmarks, highlights or the search, whichever was open last. */
export function openContents(book: OpenBook, page = getLastNavigationMenuTab()) {
  pushOnce(router, {
    pathname: `/navigation-menu/${page}`,
    params: { ...book, mode: "text" },
  })
}

export function openReadingSettings({ uuid }: OpenBook) {
  pushOnce(router, { pathname: "/reading-settings", params: { uuid } })
}

export function openSpeed({ uuid }: OpenBook) {
  pushOnce(router, { pathname: "/speed-menu", params: { uuid } })
}

/** The player comes up over the reader, which is there again when it closes. */
export function openPlayer(book: OpenBook) {
  pushOnce(router, { pathname: "/listen/[uuid]", params: { ...book } })
}

export function openBookDetails(segments: readonly string[], book: OpenBook) {
  pushOnce(router, bookHref(segments, book.uuid))
}

/** To where the book was opened from. A link opens the reader with nothing behind it. */
export function leaveReader() {
  if (router.canGoBack()) router.back()
  else router.replace("/")
}
