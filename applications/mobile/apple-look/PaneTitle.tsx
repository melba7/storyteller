// LOFI-FORK: a list's title when it stands in one half of the open phone (see FORK.md).
import { View, useWindowDimensions } from "react-native"

import { Text } from "@/components/ui/text"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { useHalf } from "./Halves"

/** From the title's baseline to where iOS lets a page begin under its bar. */
const ABOVE_PAGE = 24
/** What lies under the baseline of a line of text, as a part of its height. */
const UNDER_BASELINE = 0.2
/** The line of the `pageTitle` style (apple-look/type.ts), and how far it may grow in the bar's row. */
const LINE = 32.2
const MOST = 1.5
/** The account button stands at the end of this row, a little into the page. */
const ACCOUNT = 44

/**
 * The title of a list in one half of the open phone. iOS draws a page's title at the left end of
 * the glass, over the wrong list, so the bar's title is hidden there (`ScreenBar` does it with
 * `halves`) and each list starts with this. It stands in the bar's row, on the line where iOS would
 * have the title, takes no room from the list and leaves with it. Outside `Halves` it is nothing.
 */
export function PaneTitle({ children }: { children: string }) {
  const { left, right } = usePageFrame()
  const { fontScale } = useWindowDimensions()
  const half = useHalf()
  if (half === null) return null
  const line = LINE * Math.min(MOST, fontScale)
  return (
    <View style={{ height: 0 }}>
      <Text
        variant="pageTitle"
        numberOfLines={1}
        maxFontSizeMultiplier={MOST}
        style={{
          position: "absolute",
          left,
          right: half === "right" ? right + ACCOUNT : right,
          bottom: ABOVE_PAGE - line * UNDER_BASELINE,
        }}
      >
        {children}
      </Text>
    </View>
  )
}
