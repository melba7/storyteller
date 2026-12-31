// LOFI-FORK: the moves between Books and Podcasts (see FORK.md).
import { type useRouter } from "expo-router"

import { lastTabSegments, tabsAreBare } from "@/modules/podcasts/lastTab"
import { HAS_TABS, HOME_HREF, tabBase } from "@/modules/podcasts/routes"

import { bookHref } from "./bookRoutes"
import { type Section, sectionNow, showSection } from "./section"
import { TAB_ROOTS } from "./tabRoots"

type Router = ReturnType<typeof useRouter>

/** The first page that a tab has in one of the halves. `segments` name the tab. */
export function firstPage(
  segments: readonly string[],
  section: Section,
): string {
  const tab = tabBase(segments)
  return section === "podcasts" ? tab : `${tab}/${TAB_ROOTS[section]}`
}

/** Whether the page with these segments is a tab's first page. */
function isFirstPage(segments: readonly string[]): boolean {
  const last = segments.at(-1) ?? ""
  return last === TAB_ROOTS.books || last.startsWith("(")
}

/** The tab that one left for Books. */
let left = HOME_HREF

/**
 * The switch at the top of a tab. Books has Home only, so it leads there, and Podcasts leads back to
 * the tab one came from. On the open phone the switch also stands beside a list; there the half one
 * is in leads back to the tab's first page.
 */
export function goToSection(
  router: Pick<Router, "dismissTo" | "navigate">,
  segments: readonly string[],
  target: Section,
): void {
  const tab = tabBase(segments)
  const changes = target !== sectionNow()
  if (changes && target === "books") left = tab
  const to = target === "books" ? HOME_HREF : changes ? left : tab
  showSection(target)
  if (to !== tab) router.navigate(to)
  else if (!changes && !isFirstPage(segments))
    router.dismissTo(firstPage(segments, target))
}

/**
 * Closes whatever lies over the tabs, and shows the first page of Books, or of the tab one was in
 * when it is to be Podcasts.
 */
export function toTheTabs(
  router: Pick<Router, "dismissTo" | "navigate">,
  section: Section,
): void {
  showSection(section)
  if (!HAS_TABS) {
    router.dismissTo("/")
    return
  }
  const last = lastTabSegments()
  const tab = section === "books" ? ["(home)"] : last
  // `dismissTo` closes pages, but with none over the tabs it leads to no other tab.
  if (tabsAreBare() && tabBase(tab) !== tabBase(last))
    router.navigate(tabBase(tab))
  else router.dismissTo(firstPage(tab, section))
}

/**
 * From the reader or a player, which lie over the tabs, down to the book's page in Books. A link
 * from up there would put a second set of tabs on top.
 */
export function leaveForBook(
  router: Pick<Router, "dismissTo">,
  uuid: string,
): void {
  showSection("books")
  router.dismissTo(bookHref(uuid))
}

/** The same from a book that is gone, whose own page would be empty: down to the bookcase. */
export function leaveForLibrary(router: Pick<Router, "dismissTo">): void {
  showSection("books")
  router.dismissTo(HAS_TABS ? firstPage(["(home)"], "books") : "/")
}
