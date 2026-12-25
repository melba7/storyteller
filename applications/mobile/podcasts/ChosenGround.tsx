// LOFI-FORK: the row in an order whose episode stands beside the list (see docs/POLISH-DESIGN.md,
// FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { CHOSEN } from "@/modules/podcasts/episodeRowSize"

/** From the end of a row's content to the page's side: the handle of `DragList`. */
const HANDLE = 44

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
    <View className="h-full">
      {chosen ? (
        <View
          className="absolute inset-y-0"
          style={{
            left: -CHOSEN.margin,
            right: -HANDLE - CHOSEN.margin,
            borderRadius: CHOSEN.corner,
            backgroundColor: card,
          }}
        />
      ) : null}
      {children}
    </View>
  )
}
