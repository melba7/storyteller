// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { Library } from "@/podcasts/Library"
import { useTabDrawn } from "@/podcasts/useTabDrawn"

/** Drawn once seen or once the section has slid in (modules/podcasts/tabWarm.ts). */
export default function LibraryScreen() {
  return useTabDrawn("(library)") ? <Library /> : null
}
