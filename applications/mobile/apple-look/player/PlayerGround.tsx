// LOFI-FORK: hands both players' parts their colours and their place (see FORK.md).
import { type ReactNode, createContext, use } from "react"

import { ToneProvider } from "@/apple-look/Tone"

import { type PlayerColors, playerColors } from "./playerColors"
import { type ListRoom } from "./playerPlan"

const Colors = createContext<PlayerColors>(playerColors(null))

/** Also for rows and pills that ask `useTone()`: they stand on the cover's colour here. */
export function PlayerGround({
  colors,
  children,
}: {
  colors: PlayerColors
  children: ReactNode
}) {
  return (
    <Colors value={colors}>
      <ToneProvider cover={colors.ground[0]}>{children}</ToneProvider>
    </Colors>
  )
}

/** The colours of the player around the caller (plain grey outside of one). */
export function usePlayerColors(): PlayerColors {
  return use(Colors)
}

export interface PlayerSpot {
  /** The width of the column of controls, known before anything is drawn. */
  width: number
  /** The ground's colour behind the track: what cuts it into chapters. */
  ground: string
  /** The colour of a pill between the buttons and the last row. */
  pill: string
  /** Close and "…" are round buttons in the strip, a symbol in a corner, or a bar and a symbol. */
  bars: "strip" | "corner" | "top"
  /** The room of the list in a panel that leaves the words in sight. */
  list: ListRoom
}

const Spot = createContext<PlayerSpot>({
  width: 342,
  ground: "#1f1f1f",
  pill: "#373737",
  bars: "top",
  list: { top: 0, width: 342, height: 0 },
})

export const PlayerSpotProvider = Spot

/** Where the caller stands in the player's frame. */
export function usePlayerSpot(): PlayerSpot {
  return use(Spot)
}
