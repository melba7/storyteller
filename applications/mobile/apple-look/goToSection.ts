// LOFI-FORK: the moves between Books and Podcasts (see FORK.md).
import { type useRouter } from "expo-router"

export type Section = "books" | "podcasts"

/** Goes from the section one is in to `target`. */
export function goToSection(
  router: Pick<ReturnType<typeof useRouter>, "push" | "dismissTo">,
  current: Section,
  target: Section,
) {
  if (target === current) return
  if (target === "podcasts") router.push("/podcasts")
  // Back to the Books home that is already at the bottom, without stacking another.
  else router.dismissTo("/")
}
