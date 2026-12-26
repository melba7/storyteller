// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Discover } from "@/podcasts/Discover"
import { LatestGridSkeleton } from "@/podcasts/LatestGridSkeleton"
import { SectionHeader } from "@/podcasts/SectionHeader"
import { TabWaiting } from "@/podcasts/TabWaiting"
import { useGridFrame } from "@/podcasts/usePageFrame"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Its bar and switch at once; the page once seen, or in a quiet moment (modules/podcasts/tabWarm.ts). */
export default function DiscoverScreen() {
  const grid = useGridFrame("shows")
  return useTabDrawn("(new)") ? (
    <Discover />
  ) : (
    <TabWaiting title="New">
      <SectionHeader first title="Latest Episodes" />
      <LatestGridSkeleton grid={grid} />
    </TabWaiting>
  )
}
