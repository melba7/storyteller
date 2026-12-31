// LOFI-FORK: the first page of each tab, one for each half (see docs/POLISH-DESIGN.md, FORK.md).
//
// Every tab has two first pages, Podcasts' ("index") and Books' ("books"). The one of the half
// that is shown lies at the bottom of the tab's stack. The other one waits behind the stack, as
// the router keeps a page that it has drawn ahead: iOS does not show it, but it stays drawn and
// keeps its place.
import { type Section } from "./section"

/** The route of a half's first page in each tab. */
export const TAB_ROOTS: Record<Section, "index" | "books"> = {
  podcasts: "index",
  books: "books",
}

/** The pages of a tab that belong to Books. All others are Podcasts'. */
const BOOK_PAGES: ReadonlySet<string> = new Set([
  "book/[uuid]",
  "shelf/[type]",
  "author/[uuid]",
  "narrator/[uuid]",
  "series/[uuid]",
  "collection/[uuid]",
  "tag/[uuid]",
])

interface TabRoute {
  key?: string
  name: string
}

/** A stack's state: the pages up to `index` are open, the ones after it only drawn ahead. */
interface TabState {
  key?: string
  index: number
  routes: readonly TabRoute[]
}

/**
 * A new first page. It has a name of its own in its tab, in the form the router gives a page
 * ("books:0-0-1"): a tab asks for it twice when it comes to the front in the same moment, and with
 * two names the page was drawn, thrown away and drawn again.
 */
function newRoot(name: string, stack: string | undefined): TabRoute {
  if (stack === undefined) return { name }
  return { name, key: `${name}:${stack.split(":").at(-1)}-${name}` }
}

function isRoot(route: TabRoute): boolean {
  return route.name === TAB_ROOTS.podcasts || route.name === TAB_ROOTS.books
}

function halfOf(route: TabRoute): Section {
  return BOOK_PAGES.has(route.name) ? "books" : "podcasts"
}

/**
 * The other half, when one of its pages was opened over this one's first page: "Go to Show" in the
 * mini player's menu while the tabs show Books. The whole app goes there with it, so that no way
 * back leads from Podcasts to Books.
 */
export function openedHalf(
  { index, routes }: TabState,
  section: Section,
): Section | null {
  const top = routes[index]
  const isSettled = routes[0]?.name === TAB_ROOTS[section]
  if (!top || !isSettled || isRoot(top)) return null
  const half = halfOf(top)
  return half === section ? null : half
}

/**
 * The index and the routes that a tab's stack should have while `section` is shown, or null when
 * it has them already. A half's first page is made when the half is first shown. A page that a
 * link opened alone gets its first page under it. Pages of the half one leaves are closed, and so
 * are the pages under a first page that a link opened once more.
 */
export function rootsFor(
  state: TabState,
  section: Section,
): { index: number; routes: TabRoute[] } | null {
  const wanted = TAB_ROOTS[section]
  const open = state.routes.slice(0, state.index + 1)
  const [first, ...above] = open
  if (first?.name === wanted && !above.some(isRoot)) return null

  const all = [...state.routes]
  const root =
    all.find((route) => route.name === wanted) ?? newRoot(wanted, state.key)
  const other = all.find((route) => isRoot(route) && route.name !== wanted)
  const last = open.findLastIndex((route) => route.name === wanted)
  const leaves = last === -1 && first !== undefined && isRoot(first)
  const pages = open
    .slice(last + 1)
    .filter((route) => !isRoot(route))
    .filter((route) => !leaves || halfOf(route) === section)
  const ahead = all.slice(state.index + 1).filter((route) => !isRoot(route))
  return {
    index: pages.length,
    routes: [root, ...pages, ...(other ? [other] : []), ...ahead],
  }
}
