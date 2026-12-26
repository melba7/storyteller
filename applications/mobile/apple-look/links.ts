// LOFI-FORK: where links into the app lead, now that both halves are in the tabs (see FORK.md).
//
// Links from outside (a notification, another app, the tour) still name upstream's addresses of
// the book pages. On iOS those pages are in the tabs, so the address is changed before the router
// reads it (app/+native-intent.tsx).
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import {
  ACCOUNT_HREF,
  ACCOUNT_STATS_HREF,
  tabBase,
} from "@/modules/podcasts/routes"

import { type Section } from "./section"

/** The pages of Books that stand in every tab, by the first word of their address. */
const BOOK_PAGES = [
  "book",
  "shelf",
  "author",
  "narrator",
  "series",
  "collection",
  "tag",
]

/** Upstream's pages that have become a part of another one. */
const MOVED: Record<string, string> = {
  settings: ACCOUNT_HREF,
  server: `${ACCOUNT_HREF}/server`,
  "listening-stats": ACCOUNT_STATS_HREF,
}

/** An address of the app without its scheme: "book/7" for "storyteller:///book/7". */
const withoutScheme = (path: string) =>
  path.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/^\/+/, "")

/**
 * The address in the tabs for one of upstream's, with whatever follows it kept. The bare address of
 * the app is Books' Home, as it is for upstream. Any other address stays as it is.
 */
export function intoTabs(path: string): string {
  // The router skips an empty answer (modules/podcasts/launchSection.ts).
  if (path === "") return path
  const address = withoutScheme(path)
  const page = /^[^/?#]*/.exec(address)?.[0] ?? ""
  const tab = tabBase(lastTabSegments())
  if (page === "") return `${tabBase([])}/books`
  if (page === "search")
    return `${tabBase(["(search)"])}/books${address.slice(page.length)}`
  if (BOOK_PAGES.includes(page)) return `${tab}/${address}`
  const moved = MOVED[page]
  return moved ? moved + address.slice(page.length) : path
}

/** The half that a page in the tabs belongs to, or null for a page above them. */
export function halfOfLink(path: string): Section | null {
  const inTab = /\/podcasts\/\(tabs\)\/\([a-z]+\)(?:\/([^/?#]*))?/.exec(path)
  if (!inTab) return null
  const page = inTab[1] ?? ""
  return page === "books" || BOOK_PAGES.includes(page) ? "books" : "podcasts"
}
