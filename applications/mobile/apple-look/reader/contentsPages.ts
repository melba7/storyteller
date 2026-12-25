// LOFI-FORK: the pages of the contents sheet (see docs/POLISH-DESIGN.md, FORK.md).
import { type NavigationMenuTab } from "@/components/toolbarItems/navigation/navigationMenuSessionState"

import { type Segment } from "@/apple-look/Segments"

const PAGES: readonly Segment<NavigationMenuTab>[] = [
  { id: "toc", label: "Chapters" },
  { id: "bookmarks", label: "Bookmarks" },
  { id: "highlights", label: "Highlights" },
  { id: "search", label: "Search" },
]

/** An audiobook has no words to search in. */
export function contentsPages(
  format: "readaloud" | "ebook" | "audiobook" | undefined,
): readonly Segment<NavigationMenuTab>[] {
  return format === "audiobook"
    ? PAGES.filter(({ id }) => id !== "search")
    : PAGES
}
