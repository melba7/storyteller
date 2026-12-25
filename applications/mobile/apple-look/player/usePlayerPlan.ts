// LOFI-FORK: the plan of both players for the window as it is now (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { useMemo, useState } from "react"
import { useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { useHalfFolded } from "@/apple-look/useHalfFolded"

import { type PlayerSpot } from "./PlayerGround"
import { type PlayerColors, groundAt } from "./playerColors"
import {
  type PlayerPlan,
  type PlayerWindow,
  playerPlan,
  titleLinesFor,
} from "./playerPlan"

/** What the words beside the title take away from its width: "…", and the small picture. */
const BESIDE_TITLE = { menu: 44, mark: 72 } as const

export interface LaidPlayer {
  window: PlayerWindow
  plan: PlayerPlan
  spot: PlayerSpot
  /** For the title: how many lines it takes, told once it is drawn. */
  onLines: (lines: number) => void
}

/**
 * Where everything stands. How many lines the title takes is a good guess until it is drawn, and
 * then it is known.
 */
export function usePlayerPlan({
  colors,
  title,
  shape = 1,
  middle,
  mark = false,
  menu = false,
}: {
  colors: PlayerColors
  title: string
  shape?: number
  middle: number
  mark?: boolean
  menu?: boolean
}): LaidPlayer {
  const { width, height, left, right } = useWindowFrame()
  const { top, bottom } = useSafeAreaInsets()
  const strip = useVerticalBarEdgeIOS()
  const bent = useHalfFolded()
  const { fontScale } = useWindowDimensions()
  const [drawn, setDrawn] = useState({ title: "", width: 0, lines: 1 })
  const window = useMemo(
    () => ({
      width,
      height,
      insets: { top, bottom, left, right },
      strip,
      bent,
      fontScale,
    }),
    [width, height, top, bottom, left, right, strip, bent, fontScale],
  )

  const block = playerPlan(window, { titleLines: 1, shape, middle }).block
  const beside =
    (menu && strip === null ? BESIDE_TITLE.menu : 0) +
    (mark ? BESIDE_TITLE.mark : 0)
  const room = block.width - beside
  const titleLines =
    drawn.title === title && drawn.width === room
      ? drawn.lines
      : titleLinesFor(title, room, fontScale)
  const plan = playerPlan(window, { titleLines, shape, middle })
  return {
    window,
    plan,
    spot: {
      width: plan.block.width,
      ground: groundAt(colors, plan.trackAt),
      beside: plan.beside,
      bars: strip !== null ? "strip" : plan.corner !== null ? "corner" : "top",
    },
    onLines: (lines) => {
      if (
        drawn.title !== title ||
        drawn.width !== room ||
        drawn.lines !== lines
      ) {
        setDrawn({ title, width: room, lines })
      }
    },
  }
}
