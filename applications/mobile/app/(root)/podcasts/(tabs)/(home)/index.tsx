// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Home } from "@/podcasts/Home"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Drawn once seen or once the section has slid in (modules/podcasts/tabWarm.ts). */
export default function HomeScreen() {
  return useTabDrawn("(home)") ? <Home /> : null
}
