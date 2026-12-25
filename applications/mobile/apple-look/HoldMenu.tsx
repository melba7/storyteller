// LOFI-FORK: iOS's own menu for what one holds (see modules/podcasts/ios/HoldMenu.swift, FORK.md).
import { type ReactNode } from "react"
import { type StyleProp, type ViewStyle } from "react-native"

import { type MenuLayout } from "@/modules/podcasts/episodeMenuModel"
import { OwnSwipeView } from "@/modules/podcasts/ownSwipeView"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { useTone } from "./Tone"

/**
 * Opens a menu when what is inside is held: it lifts off the page as it is, with the menu beside
 * it. One native view, so it can go around every tile of a shelf, also around a tile that zooms.
 * `onOpen` answers a tap on what was lifted.
 */
export function HoldMenu({
  layout,
  onSelect,
  onOpen,
  margin = 10,
  style,
  children,
}: {
  layout: MenuLayout
  onSelect: (id: string) => void
  onOpen?: (() => void) | undefined
  /** How far the ground behind the lifted tile goes past its sides. */
  margin?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const { card } = useTone()
  return (
    <OwnSwipeView
      style={style}
      swipes={false}
      hold={layoutEntries(layout)}
      holdGround={card}
      holdMargin={margin}
      onHold={({ nativeEvent: { id } }) => {
        if (id === "open") onOpen?.()
        else onSelect(id)
      }}
    >
      {children}
    </OwnSwipeView>
  )
}
