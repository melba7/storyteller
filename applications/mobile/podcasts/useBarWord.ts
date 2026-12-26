// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type SFSymbol } from "sf-symbols-typescript"
import { useCSSVariable } from "uniwind"

/**
 * What a top bar button with a word to it shows: always its symbol, X for Cancel and a check for
 * Save. An iPhone Duo keeps words in the bar at the top, which goes away while the page is scrolled
 * down, so at the end of a long page there was no Save. A symbol goes into the strip at the side and
 * stays. iOS keeps the word for its own menu of the buttons that don't fit. The check stands only
 * where something is saved, and it is the bar's one filled button.
 */
export function useBarWord() {
  const fill = useCSSVariable("--color-primary-fill") as string
  return (word: string, symbol: SFSymbol) => ({
    children: word,
    icon: symbol,
    ...(symbol === "checkmark"
      ? { variant: "done" as const, tintColor: fill }
      : {}),
  })
}
