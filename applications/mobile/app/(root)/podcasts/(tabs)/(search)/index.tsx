// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Search } from "@/podcasts/Search"

/**
 * Drawn at once, unlike the other tabs (podcasts/useTabDrawn.ts): it is a light page, and iOS sets
 * up a tab's bar, here with the search field, when the tab is first shown.
 */
export default function SearchScreen() {
  return <Search />
}
