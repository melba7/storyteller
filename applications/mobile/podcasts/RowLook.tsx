// LOFI-FORK: what the podcasts section's rows are drawn with (see docs/POLISH-DESIGN.md, FORK.md).
import { Bookmark, Check, Video } from "lucide-react-native"
import { type ReactNode } from "react"
import { View, type ViewProps, useWindowDimensions } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import {
  DOWNLOAD,
  END_OUT,
  ORDER_ROW,
  orderTitleLines,
} from "@/modules/podcasts/episodeRowSize"
import { orderRowHeight } from "@/modules/podcasts/playerFrame"

import { Artwork } from "./Artwork"
import { SFIcon } from "./SFIcon"

/** How big the signs of a grey line are. */
const SIGN = 12

/** The colours of a row on a sheet of an artwork's colour; elsewhere they come from `useTone`. */
export type RowColors = { ink: string; muted: string; tint: string }

/** The small quiet signs before the date: what its words do not say. Null when there are none. */
export function rowSigns({
  played,
  saved,
  video,
  color,
}: {
  played: boolean
  saved: boolean
  video: boolean
  color: string
}): ReactNode {
  if (!played && !saved && !video) return null
  const look = { size: SIGN, color }
  return (
    <>
      {played ? <SFIcon name="checkmark" fallback={Check} {...look} /> : null}
      {saved ? (
        <SFIcon name="bookmark.fill" fallback={Bookmark} filled {...look} />
      ) : null}
      {video ? (
        <SFIcon name="video.fill" fallback={Video} filled {...look} />
      ) : null}
    </>
  )
}

/**
 * A row in an order: the cover, the title on one line (two with very large text) and a quiet line
 * under it, then the sign of its download and `end` at the right. A list whose rows can have that
 * sign gives null for a row without one, which keeps its room, so no title changes when a download
 * begins. The line under the row starts at its words; a list that draws its own passes
 * `line={false}`. `spoken` is what the words are to VoiceOver, which reads them apart from the
 * button at the right.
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
  const { fontScale } = useWindowDimensions()
  const lines = orderTitleLines(fontScale)
  const ink = titleColor ?? colors?.ink ?? tone.ink
  const muted = colors?.muted ?? tone.quiet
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
        <View className="flex-1" {...spoken}>
          <Text
            variant="queueTitle"
            style={{ color: ink }}
            numberOfLines={lines}
            maxFontSizeMultiplier={1.5}
          >
            {title}
          </Text>
          <Text
            variant="caption"
            style={{ color: muted }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.5}
          >
            {text}
          </Text>
        </View>
        {sign === undefined ? null : (
          <View
            className="items-center"
            style={{ width: DOWNLOAD.size, marginLeft: ORDER_ROW.beforeSign }}
          >
            {sign}
          </View>
        )}
        {end ? <View style={{ marginRight: -END_OUT }}>{end}</View> : null}
      </View>
    </View>
  )
}
