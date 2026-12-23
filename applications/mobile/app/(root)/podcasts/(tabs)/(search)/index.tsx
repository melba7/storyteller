// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Search } from "@/podcasts/Search"

/**
 * Drawn at once, unlike the other tabs (podcasts/useTabDrawn.ts): iOS opens the search field as
 * the tab is chosen, and a field that came with the page a moment later stayed closed.
 */
export default function SearchScreen() {
  return <Search />
}
