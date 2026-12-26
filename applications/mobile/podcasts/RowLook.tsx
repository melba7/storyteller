// LOFI-FORK: what the podcasts section's rows are drawn with (see docs/POLISH-DESIGN.md, FORK.md).
import { Bookmark, Check, Video } from "lucide-react-native"
import { type ReactNode } from "react"
import { View, type ViewProps } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { useFontScale } from "@/apple-look/useFontScale"
import { Text } from "@/components/ui/text"
import { type RowSign } from "@/modules/podcasts/episodeRowLook"
import {
  DOWNLOAD,
  END_OUT,
  ORDER_ROW,
  orderTitleLines,
} from "@/modules/podcasts/episodeRowSize"
import { orderRowHeight, orderRowRoom } from "@/modules/podcasts/playerFrame"

import { Artwork } from "./Artwork"
import { SFIcon } from "./SFIcon"

/** How big the sign of a grey line is. */
const SIGN = 12

/** The colours of a row on a sheet of an artwork's colour; elsewhere they come from `useTone`. */
export type RowColors = { ink: string; muted: string; tint: string }

const DATE_SIGNS = {
  played: { name: "checkmark", fallback: Check },
  saved: { name: "bookmark.fill", fallback: Bookmark, filled: true },
  video: { name: "video.fill", fallback: Video, filled: true },
} as const

/** The one small quiet sign before the date; see `rowSign`. The row's words say it to VoiceOver. */
export function DateSign({ sign }: { sign: RowSign }) {
  return <SFIcon {...DATE_SIGNS[sign]} size={SIGN} color={useTone().quiet} />
}

/**
 * A row in an order: the cover, the title on up to two lines (three with very large text) and a
 * quiet line under it, which ends with the small sign of its download. `end` stands at the right.
 * The row is as high as its words ask for. The line under the row starts at its words; a list that
 * draws its own passes `line={false}`. `spoken` is what the words are to VoiceOver, which reads
 * them apart from the button at the right. Put it in a view whose children stand side by side.
 */
export function OrderRowLook({
  uri,
  title,
  text,
  sign,
  end,
  line = false,
  colors,
  titleColor,
  spoken,
}: {
  uri: string | null
  title: string
  text: string
  sign?: ReactNode
  end?: ReactNode
  line?: boolean
  colors?: RowColors | undefined
  titleColor?: string | undefined
  spoken?: ViewProps
}) {
  const tone = useTone()
  const fontScale = useFontScale()
  const ink = titleColor ?? colors?.ink ?? tone.ink
  const muted = colors?.muted ?? tone.quiet
  const room = orderRowRoom(fontScale)
  return (
    <View
      className="flex-1 flex-row items-center"
      style={{ minHeight: orderRowHeight(fontScale), columnGap: ORDER_ROW.gap }}
    >
      <Artwork uri={uri} size={ORDER_ROW.picture} className="rounded-[5px]" />
      <View
        className="flex-1 flex-row items-center self-stretch"
        style={
          line ? { borderBottomWidth: 1, borderBottomColor: tone.line } : null
        }
      >
        <View
          className="flex-1"
          // The line under the row is one of the points that the words keep free.
          style={{ paddingTop: room, paddingBottom: line ? room - 1 : room }}
          {...spoken}
        >
          <Text
            variant="queueTitle"
            style={{ color: ink }}
            numberOfLines={orderTitleLines(fontScale)}
            maxFontSizeMultiplier={1.5}
          >
            {title}
          </Text>
          <View
            className="flex-row items-center"
            style={{ columnGap: DOWNLOAD.afterWords }}
          >
            <Text
              variant="caption"
              className="shrink"
              style={{ color: muted }}
              numberOfLines={1}
              maxFontSizeMultiplier={1.5}
            >
              {text}
            </Text>
            {sign}
          </View>
        </View>
        {end ? <View style={{ marginRight: -END_OUT }}>{end}</View> : null}
      </View>
    </View>
  )
}
