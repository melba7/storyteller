// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Library } from "@/podcasts/Library"
import { TabWaiting } from "@/podcasts/TabWaiting"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Its bar and switch at once; the page once seen or once the section has slid in (modules/podcasts/tabWarm.ts). */
export default function LibraryScreen() {
  return useTabDrawn("(library)") ? (
    <Library />
  ) : (
    <TabWaiting title="Library" menu shape="rows" more />
  )
}
