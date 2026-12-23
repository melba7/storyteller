// LOFI-FORK: the moves between Books and Podcasts (see FORK.md).
import { type useRouter } from "expo-router"

import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { pushOnce, tabBase } from "@/modules/podcasts/routes"
import { podcastsSwitchedTo } from "@/modules/podcasts/tabWarm"

export type Section = "books" | "podcasts"

/** Goes from the section one is in to `target`. */
export function goToSection(
  router: Pick<ReturnType<typeof useRouter>, "push" | "dismissTo">,
  current: Section,
  target: Section,
) {
  if (target === current) return
  // Once for a fast double tap on the switch, or Podcasts lies on the stack twice.
  // It opens in the tab one left it in.
  // The tab it opens shows its bar and switch while it slides in, and draws its page after.
  if (target === "podcasts") {
    podcastsSwitchedTo()
    pushOnce(router, tabBase(lastTabSegments()))
  }
  // Back to the Books home that is already at the bottom, without stacking another.
  else router.dismissTo("/")
}
