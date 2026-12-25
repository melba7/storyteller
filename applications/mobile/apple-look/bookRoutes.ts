// LOFI-FORK: the addresses of the book pages (see FORK.md).
//
// Every link to a book page comes from here and not from a written address, so that one opened in
// a tab stays in that tab, like a podcast's pages (modules/podcasts/routes.ts).

export type ShelfType =
  | "currently-reading"
  | "read"
  | "on-device"
  | "next-up"
  | "start-reading"
  | "recently-added"

export type BookGroup = "author" | "narrator" | "series" | "collection" | "tag"

/** A book's page. `segments` are the present page's (`useSegments()`). */
export function bookHref(_segments: readonly string[], uuid: string) {
  return { pathname: "/book/[uuid]" as const, params: { uuid } }
}

/** The page of one of Books' own shelves. */
export function shelfHref(_segments: readonly string[], type: ShelfType) {
  return { pathname: "/shelf/[type]" as const, params: { type } }
}

/** The page of an author, a narrator, a series, a collection or a tag. */
export function bookGroupHref(
  _segments: readonly string[],
  group: BookGroup,
  uuid: string,
) {
  return { pathname: `/${group}/[uuid]` as const, params: { uuid } }
}
