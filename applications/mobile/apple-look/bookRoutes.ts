// LOFI-FORK: the addresses of the book pages (see FORK.md).
//
// Every link to a book page comes from here and not from a written address, so that one opened in
// a tab stays in that tab, under the tab bar, like a podcast's pages (modules/podcasts/routes.ts).
// A page above the tabs (the reader, a player) names none: its links lead into the last tab.
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { HAS_TABS, tabBase } from "@/modules/podcasts/routes"

import { sectionNow } from "./section"

function inTab(segments: readonly string[], page: string): string {
  if (!HAS_TABS) return `/${page}`
  // Books shows Home alone, so its pages open there.
  if (sectionNow() === "books") return `${tabBase(["(home)"])}/${page}`
  const tab = segments.includes("(tabs)") ? segments : lastTabSegments()
  return `${tabBase(tab)}/${page}`
}

export type ShelfType =
  | "currently-reading"
  | "read"
  | "on-device"
  | "next-up"
  | "start-reading"
  | "recently-added"

export type BookGroup = "author" | "narrator" | "series" | "collection" | "tag"

/** A book's page. `segments` are the present page's (`useSegments()`). */
export function bookHref(segments: readonly string[], uuid: string) {
  return { pathname: inTab(segments, "book/[uuid]"), params: { uuid } }
}

/** The page of one of Books' own shelves. */
export function shelfHref(segments: readonly string[], type: ShelfType) {
  return { pathname: inTab(segments, "shelf/[type]"), params: { type } }
}

/** The page of an author, a narrator, a series, a collection or a tag. */
export function bookGroupHref(
  segments: readonly string[],
  group: BookGroup,
  uuid: string,
) {
  return { pathname: inTab(segments, `${group}/[uuid]`), params: { uuid } }
}
