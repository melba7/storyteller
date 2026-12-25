// LOFI-FORK: the words and controls of a player (see docs/POLISH-DESIGN.md, FORK.md).
import { type ComponentProps, type ReactNode } from "react"
import { View } from "react-native"
import Animated from "react-native-reanimated"

import { type PlayerSecondLine, PlayerWords } from "./PlayerWords"
import { type PlayerPlan, ROW } from "./playerPlan"

export interface PlayerBlockContent {
  /** The line over the title: the date, or the chapter. */
  over?: string | null | undefined
  title: string
  /** The line under the title: the show or the author, which it leads to. */
  second?: PlayerSecondLine | null | undefined
  /** A small picture beside the title, 60 points high. */
  mark?: ReactNode
  /** `PlayerTrack`, `PlayerTransport`, `PlayerVolume` (or a pill) and `PlayerRow`. */
  track: ReactNode
  transport: ReactNode
  /** Between the buttons and the last row, and how high it is. */
  middle?: { height: number; content: ReactNode } | null | undefined
  row: ReactNode
}

/** It stands on its foot, so a longer title grows upwards and no button ever moves. */
export function PlayerBlock({
  plan,
  content,
  menu,
  onLines,
  covered = false,
  words,
}: {
  plan: PlayerPlan
  content: PlayerBlockContent
  menu?: ReactNode
  onLines: (lines: number) => void
  /** The head of a panel says the words, so nobody can press or hear them here. */
  covered?: boolean
  /** How the words fade meanwhile. */
  words?: ComponentProps<typeof Animated.View>["style"]
}) {
  const { middle } = content
  return (
    <View
      pointerEvents="box-none"
      className="absolute"
      style={{ ...plan.block }}
    >
      <Animated.View
        style={words}
        pointerEvents={covered ? "none" : "auto"}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
      >
        <PlayerWords
          over={content.over}
          title={content.title}
          second={content.second}
          lines={plan.titleLines}
          onLines={onLines}
          picture={content.mark}
          menu={menu}
        />
      </Animated.View>
      {content.track}
      <View style={{ marginTop: plan.gaps.buttons, height: ROW.buttons }}>
        {content.transport}
      </View>
      {middle ? (
        <View style={{ marginTop: plan.gaps.middle, height: middle.height }}>
          {middle.content}
        </View>
      ) : null}
      <View style={{ marginTop: plan.gaps.row, height: ROW.last }}>
        {content.row}
      </View>
    </View>
  )
}

/** Puts something by its middle. */
export function At({
  x,
  y,
  children,
}: {
  x: number
  y: number
  children: ReactNode
}) {
  return (
    <View
      pointerEvents="box-none"
      className="absolute h-20 w-[200px] items-center justify-center"
      style={{ left: x - 100, top: y - 40 }}
    >
      {children}
    </View>
  )
}
