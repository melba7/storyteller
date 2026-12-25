// LOFI-FORK: a page's title where the bars' buttons stand at the side (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { View, useWindowDimensions } from "react-native"

import { Text } from "@/components/ui/text"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { useHalf, useStandingFold } from "./Halves"
import { useWindowFrame } from "./WindowFrame"
import { fieldUnderTitle } from "./sheetFrame"
import { useHalfFolded } from "./useHalfFolded"
import { useWhenSeen } from "./useWhenSeen"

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
 * A page's title, or the title of one half of the open phone. Put it first into what the page
 * scrolls. With the strip at the side `ScreenBar` leaves the title to this: iOS would draw it 16
 * points left of the page's edge on the open phone, over the wrong list where there are two, and
 * small now and then. It stands in the bar's row, on the line where iOS would have it, takes no
 * room from the page and leaves with it, as in Apple's own apps. Without a strip iOS draws the title
 * and this is nothing.
 */
export function PageTitle({
  account = false,
  search = false,
  whole = false,
  children,
}: {
  /** The account button is at the end of the row. */
  account?: boolean
  /** The page has iOS's search field. Where that has a row under the title, iOS draws the title. */
  search?: boolean
  /**
   * A name that can be long: it takes as many lines as it needs, and the second one pushes the page
   * down. iOS cuts a title off after one line, so this one is drawn without a strip too. Its bar has
   * `titleHidden`.
   */
  whole?: boolean
  children: string
}) {
  const { left, right } = usePageFrame()
  const { fontScale } = useWindowDimensions()
  const strip = useWhenSeen(useVerticalBarEdgeIOS())
  const window = useWindowFrame()
  const half = useHalf()
  const fold = useStandingFold()
  const bent = useHalfFolded() && fold !== null
  const line = LINE * Math.min(MOST, fontScale)
  if (whole) {
    // The first line stands where a title of one line does, over the page's own beginning.
    const above = strip === null ? 0 : ABOVE_PAGE + line * (1 - UNDER_BASELINE)
    return (
      <View
        style={{
          marginTop: -above,
          minHeight: above,
          paddingLeft: left,
          // While the phone is half folded no word lies on the fold.
          paddingRight: bent ? window.width - fold + left : right,
        }}
      >
        <Text
          variant="pageTitle"
          maxFontSizeMultiplier={MOST}
          accessibilityRole="header"
        >
          {children}
        </Text>
      </View>
    )
  }
  if (strip === null || (search && fieldUnderTitle(window))) return null
  return (
    // VoiceOver reads the title of a whole page from the bar, which has it in no colour.
    <View style={{ height: 0 }} aria-hidden={half === null}>
      <Text
        variant="pageTitle"
        numberOfLines={1}
        maxFontSizeMultiplier={MOST}
        // At the accessibility sizes half of the open phone is too narrow for "Recently Updated".
        adjustsFontSizeToFit={fontScale > MOST}
        minimumFontScale={0.7}
        style={{
          position: "absolute",
          left,
          right: account ? right + ACCOUNT : right,
          bottom: ABOVE_PAGE - line * UNDER_BASELINE,
        }}
      >
        {children}
      </Text>
    </View>
  )
}
