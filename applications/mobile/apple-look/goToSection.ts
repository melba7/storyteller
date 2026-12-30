// LOFI-FORK: the moves between Books and Podcasts (see FORK.md).
import { type useRouter } from "expo-router"

import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { HAS_TABS, tabBase } from "@/modules/podcasts/routes"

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

/**
 * The switch at the top of a tab: all four tabs show the other half, this one first. On the open
 * phone it also stands beside a list; there the half one is in leads back to the tab's first page.
 */
export function goToSection(
  router: Pick<Router, "dismissTo">,
  segments: readonly string[],
  target: Section,
): void {
  if (target !== sectionNow()) showSection(target, true)
  else if (!isFirstPage(segments)) router.dismissTo(firstPage(segments, target))
}

/**
 * Closes whatever lies over the tabs, and shows the first page of the tab one was in, in the half
 * given.
 */
export function toTheTabs(
  router: Pick<Router, "dismissTo">,
  section: Section,
): void {
  showSection(section)
  // Books has Home only.
  const tab = section === "books" ? ["(home)"] : lastTabSegments()
  router.dismissTo(HAS_TABS ? firstPage(tab, section) : "/")
}

/**
 * From the reader or a player, which lie over the tabs, down to the tab one was in and on to the
 * book's page there. A link from up there would put a second set of tabs on top.
 */
export function leaveForBook(
  router: Pick<Router, "dismissTo">,
  uuid: string,
): void {
  showSection("books")
  router.dismissTo(bookHref([], uuid))
}

/** The same from a book that is gone, whose own page would be empty: down to the bookcase. */
export function leaveForLibrary(router: Pick<Router, "dismissTo">): void {
  showSection("books")
  router.dismissTo(HAS_TABS ? firstPage(["(home)"], "books") : "/")
}
