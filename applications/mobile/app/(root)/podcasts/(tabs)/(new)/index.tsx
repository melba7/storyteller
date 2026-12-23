// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Discover } from "@/podcasts/Discover"
import { TabWaiting } from "@/podcasts/TabWaiting"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Its bar and switch at once; the page once seen or once the section has slid in (modules/podcasts/tabWarm.ts). */
export default function DiscoverScreen() {
  return useTabDrawn("(new)") ? (
    <Discover />
  ) : (
    <TabWaiting title="New" menu heading="Latest Episodes" />
  )
}
