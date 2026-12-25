// LOFI-FORK: the podcasts section's New tab rules (see FORK.md).
import { type ForYouSuggestion } from "./categories"
import { type ChartShow } from "./charts"

/** How many of the top chart become featured cards. */
export const FEATURED_TOP = 5

/** One featured show, and the quiet word over it that says why it is there. */
export type FeaturedCard = { label: string; show: ChartShow }

/**
 * New's featured shows: the first of the top chart ("Top Show"), then the first show of each
 * "For You" suggestion, named after its category. A show appears once.
 */
export function featuredCards(
  top: readonly ChartShow[],
  suggestions: readonly ForYouSuggestion[],
): FeaturedCard[] {
  const cards: FeaturedCard[] = top
    .slice(0, FEATURED_TOP)
    .map((show) => ({ label: "Top Show", show }))
  const seen = new Set(cards.map((card) => card.show.appleId))
  for (const suggestion of suggestions) {
    const show = suggestion.shows.find((s) => !seen.has(s.appleId))
    if (!show) continue
    seen.add(show.appleId)
    cards.push({ label: suggestion.category.name, show })
  }
  return cards
}
