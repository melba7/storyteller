// LOFI-FORK: a page's title where the bars' buttons stand at the side (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { useHalf, useStandingFold } from "./Halves"
import { useWindowFrame } from "./WindowFrame"
import { titleOver } from "./sheetFrame"
import { useFontScale } from "./useFontScale"
import { useHalfFolded } from "./useHalfFolded"
import { useWhenSeen } from "./useWhenSeen"

/**
 * The line of the `pageTitle` style (apple-look/type.ts), and how far its baseline is over the place
 * where iOS lets a page begin under its bar.
 */
const TITLE = { own: 32.2, over: 24 }
/** The same for the `heading` of a half, which stands where "Episodes" does on a show's page. */
const HEADING = { own: 25.04, over: 27 }
/** What lies under the baseline of a line of text, as a part of its height. */
const UNDER_BASELINE = 0.2
/** How far the words may grow in the bar's row. */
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
  heading = false,
  children,
}: {
  /** The account button is at the end of the row. */
  account?: boolean
  /** The page has iOS's search field, which can stand under the title (`titleOver`). */
  search?: boolean
  /**
   * A name that can be long: it takes as many lines as it needs, and the second one pushes the page
   * down. iOS cuts a title off after one line, so this one is drawn without a strip too. Its bar has
   * `titleHidden`.
   */
  whole?: boolean
  /** The words head a part of the page at the left and are no page's title, so they are smaller. */
  heading?: boolean
  children: string
}) {
  const { left, right } = usePageFrame()
  const fontScale = useFontScale()
  const strip = useWhenSeen(useVerticalBarEdgeIOS())
  const window = useWindowFrame()
  const half = useHalf()
  const fold = useStandingFold()
  const bent = useHalfFolded() && fold !== null
  const { own, over } = heading ? HEADING : TITLE
  const line = own * Math.min(MOST, fontScale)
  if (whole) {
    // The first line stands where a title of one line does, over the page's own beginning.
    const above = strip === null ? 0 : over + line * (1 - UNDER_BASELINE)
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
  const field = titleOver({ strip, search, window })
  if (field === null) return null
  return (
    // VoiceOver reads the title of a whole page from the bar, which has it in no colour.
    <View style={{ height: 0 }} aria-hidden={half === null}>
      <Text
        variant={heading ? "heading" : "pageTitle"}
        numberOfLines={1}
        maxFontSizeMultiplier={MOST}
        // At the accessibility sizes half of the open phone is too narrow for "Latest Episodes".
        adjustsFontSizeToFit={fontScale > MOST}
        minimumFontScale={0.7}
        style={{
          position: "absolute",
          left,
          right: account ? right + ACCOUNT : right,
          bottom: field + over - line * UNDER_BASELINE,
        }}
      >
        {children}
      </Text>
    </View>
  )
}
