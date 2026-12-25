// LOFI-FORK: the left half of a page on the open phone (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { ScrollView, type ScrollViewProps, View } from "react-native"

import { PANE_BOTTOM } from "@/modules/podcasts/showPage"

/**
 * What stands in the left half beside a list: it stands still, and scrolls by itself only when it
 * does not fit, as with large text. iOS lays a blurred band with a hard edge over every scroll view
 * that reaches up into the bar, so this one starts where the bar ends and lets what it holds be seen
 * above itself: its first view has to pull itself up by `barHeight`.
 */
export function PaneScroll({
  color,
  barHeight,
  children,
  ...rest
}: {
  /** The page's colour. */
  color: string
  barHeight: number
  children: ReactNode
} & Omit<ScrollViewProps, "style" | "contentContainerStyle">) {
  return (
    <View className="flex-1" style={{ backgroundColor: color }}>
      <ScrollView
        style={{ flex: 1, marginTop: barHeight, overflow: "visible" }}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: PANE_BOTTOM }}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
        // A tap on the clock takes the list to its top, which iOS does for one list only.
        scrollsToTop={false}
        {...rest}
      >
        {children}
      </ScrollView>
    </View>
  )
}
