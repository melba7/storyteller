// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Search } from "@/podcasts/Search"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Drawn once seen or once the section has slid in (modules/podcasts/tabWarm.ts). */
export default function SearchScreen() {
  return useTabDrawn("(search)") ? <Search /> : null
}
