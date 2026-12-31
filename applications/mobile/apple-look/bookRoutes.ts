// LOFI-FORK: the addresses of the book pages (see FORK.md).
//
// Every link to a book page comes from here and not from a written address. Books has the Home tab
// alone, so its pages open there, wherever one is.
import { HAS_TABS, HOME_HREF } from "@/modules/podcasts/routes"

function inTab(page: string): string {
  return HAS_TABS ? `${HOME_HREF}/${page}` : `/${page}`
}

export type ShelfType =
  | "currently-reading"
  | "read"
  | "on-device"
  | "next-up"
  | "start-reading"
  | "recently-added"

export type BookGroup = "author" | "narrator" | "series" | "collection" | "tag"

/** A book's page. */
export function bookHref(uuid: string) {
  return { pathname: inTab("book/[uuid]"), params: { uuid } }
}

/** The page of one of Books' own shelves. */
export function shelfHref(type: ShelfType) {
  return { pathname: inTab("shelf/[type]"), params: { type } }
}

/** The page of an author, a narrator, a series, a collection or a tag. */
export function bookGroupHref(group: BookGroup, uuid: string) {
  return { pathname: inTab(`${group}/[uuid]`), params: { uuid } }
}
