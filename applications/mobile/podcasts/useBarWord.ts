// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { type SFSymbol } from "sf-symbols-typescript"

/**
 * What a top bar button with a word in it shows. An iPhone Duo keeps words in the bar at the
 * top, which goes away while the page is scrolled down, so at the end of a long page there was no
 * Save and no Done. A symbol goes into the strip at the side and stays. iOS keeps the word for
 * its own menu of the buttons that don't fit.
 */
export function useBarWord() {
  const strip = useVerticalBarEdgeIOS() !== null
  return (word: string, symbol: SFSymbol) =>
    strip ? { children: word, icon: symbol } : { children: word }
}
