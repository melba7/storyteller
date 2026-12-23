// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Discover } from "@/podcasts/Discover"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Drawn once seen or once the section has slid in (modules/podcasts/tabWarm.ts). */
export default function DiscoverScreen() {
  return useTabDrawn("(new)") ? <Discover /> : null
}
