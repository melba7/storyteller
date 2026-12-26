// LOFI-FORK: iOS's own menu for what one holds (see modules/podcasts/ios/HoldMenu.swift, FORK.md).
import { type ReactNode } from "react"
import { type StyleProp, type ViewStyle } from "react-native"

import { type MenuLayout } from "@/modules/podcasts/episodeMenuModel"
import { OwnSwipeView } from "@/modules/podcasts/ownSwipeView"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { useTone } from "./Tone"
import { RADIUS } from "./look"

/** The ground behind a lifted tile goes past it on all sides, with a corner around its cover's. */
const MARGIN = 10
const TILE = {
  holdMargin: MARGIN,
  holdOver: MARGIN,
  holdCorner: RADIUS.cover + MARGIN,
}

/**
 * Opens a menu when what is inside is held: it lifts off the page as it is, with the menu beside
 * it. One native view, so it can go around every tile of a shelf, also around a tile that zooms.
 * `onOpen` answers a tap on what was lifted.
 */
export function HoldMenu({
  layout,
  onSelect,
  onOpen,
  row = false,
  style,
  children,
}: {
  layout: MenuLayout
  onSelect: (id: string) => void
  onOpen?: (() => void) | undefined
  /** It is a row of a list: it is lifted as high as it is, without the line under it. */
  row?: boolean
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
      {...(row ? { holdOver: -1 } : TILE)}
      onHold={({ nativeEvent: { id } }) => {
        if (id === "open") onOpen?.()
        else onSelect(id)
      }}
    >
      {children}
    </OwnSwipeView>
  )
}
