// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { type ReactNode, createContext, useContext, useState } from "react"

import { type SheetColors, sheetColors } from "@/modules/podcasts/playerSheet"

import { type PlayerPanel } from "./PlayerPages"

const SheetContext = createContext<SheetColors>(sheetColors(null))

// The panel that shows, as the bottom row knows it, for the Playing Next button higher up.
const PanelContext = createContext<{
  shown: PlayerPanel
  setShown: (panel: PlayerPanel) => void
}>({ shown: "art", setShown: () => {} })

/**
 * Gives the player's parts the sheet's colours, so each picks light or dark ink from them, and
 * holds which panel shows.
 */
export function SheetProvider({
  value,
  children,
}: {
  value: SheetColors
  children: ReactNode
}) {
  const [shown, setShown] = useState<PlayerPanel>("art")
  return (
    <SheetContext.Provider value={value}>
      <PanelContext.Provider value={{ shown, setShown }}>
        {children}
      </PanelContext.Provider>
    </SheetContext.Provider>
  )
}

export function useShownPanel() {
  return useContext(PanelContext)
}

/** The colours of the player sheet the caller sits on (the dark fallback outside one). */
export function useSheet(): SheetColors {
  return useContext(SheetContext)
}
