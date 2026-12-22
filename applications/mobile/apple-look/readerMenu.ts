// LOFI-FORK: what the reader's small menu of colours is open for (see FORK.md).
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

/** The small menu over the page: for words that are selected, or for a highlight that is there. */
export interface ReaderMenu {
  x: number
  y: number
  locator: ReadiumLocator
  /** The highlight that was tapped; null for selected words, which can become a new one. */
  highlight: UUID | null
}

export function menuForWords(words: {
  x: number
  y: number
  locator: ReadiumLocator
}): ReaderMenu {
  return { ...words, highlight: null }
}

export function menuForHighlight(
  tapped: { x: number; y: number; id: UUID },
  locator: ReadiumLocator,
): ReaderMenu {
  return { x: tapped.x, y: tapped.y, locator, highlight: tapped.id }
}

/**
 * The page says each time that nothing is selected any more. That closes the menu of selected
 * words. The tap that opens a highlight's menu makes the page say it too, right after the tap, so
 * that menu stays: a tap beside it closes it.
 */
export function menuAfterCleared(menu: ReaderMenu | null): ReaderMenu | null {
  return menu?.highlight ? menu : null
}
