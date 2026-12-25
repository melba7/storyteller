// LOFI-FORK: the row in an order whose episode stands beside the list (see docs/POLISH-DESIGN.md,
// FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { CHOSEN, ROW_END } from "@/modules/podcasts/episodeRowSize"

/**
 * Around the content of a row of `DragList`: when it is the chosen one, the quiet ground that every
 * chosen row has lies behind it and behind its handle.
 */
export function ChosenGround({
  chosen,
  children,
}: {
  chosen: boolean
  children: ReactNode
}) {
  const { card } = useTone()
  return (
    <View>
      {chosen ? (
        <View
          className="absolute inset-y-0"
          style={{
            left: -CHOSEN.margin,
            right: -ROW_END - CHOSEN.margin,
            borderRadius: CHOSEN.corner,
            backgroundColor: card,
          }}
        />
      ) : null}
      {children}
    </View>
  )
}
