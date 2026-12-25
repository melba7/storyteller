// LOFI-FORK: what the podcasts section's rows are drawn with (see docs/POLISH-DESIGN.md, FORK.md).
import {
  Bookmark,
  Check,
  CircleAlert,
  CircleArrowDown,
  Video,
} from "lucide-react-native"
import { type ReactNode } from "react"
import { View, type ViewProps, useWindowDimensions } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { downloadFraction } from "@/modules/podcasts/downloads"
import {
  END_OUT,
  ORDER_ROW,
  orderTitleLines,
} from "@/modules/podcasts/episodeRowSize"
import { type DownloadInfo } from "@/modules/podcasts/index"
import { orderRowHeight } from "@/modules/podcasts/playerFrame"

import { Artwork } from "./Artwork"
import { ProgressRing } from "./PlayButton"
import { SFIcon } from "./SFIcon"

/** How big the signs of a grey line are. */
const SIGN = 12

/** The colours of a row on a sheet of an artwork's colour; elsewhere they come from `useTone`. */
export type RowColors = { ink: string; muted: string; tint: string }

/** A download's state in a row's grey line; nothing for an episode that is not on the phone. */
export function DownloadSign({
  info,
  colors,
}: {
  info: DownloadInfo | undefined
  colors: { muted: string; tint: string }
}) {
  if (!info) return null
  if (info.state === "downloaded" || info.state === "failed") {
    return (
      <SFIcon
        {...(info.state === "failed"
          ? { name: "exclamationmark.circle", fallback: CircleAlert }
          : { name: "arrow.down.circle.fill", fallback: CircleArrowDown })}
        size={SIGN}
        color={colors.muted}
      />
    )
  }
  return (
    <View style={{ width: SIGN, height: SIGN }}>
      <ProgressRing
        fraction={downloadFraction(info) ?? 0}
        size={SIGN}
        line={2}
        color={colors.tint}
      />
    </View>
  )
}

/** The small quiet signs before the date: what its words do not say. Null when there are none. */
export function rowSigns({
  played,
  saved,
  downloaded,
  video,
  color,
}: {
  played: boolean
  saved: boolean
  downloaded: boolean
  video: boolean
  color: string
}): ReactNode {
  if (!played && !saved && !downloaded && !video) return null
  const look = { size: SIGN, color }
  return (
    <>
      {played ? <SFIcon name="checkmark" fallback={Check} {...look} /> : null}
      {saved ? (
        <SFIcon name="bookmark.fill" fallback={Bookmark} filled {...look} />
      ) : null}
      {downloaded ? (
        <SFIcon
          name="arrow.down.circle.fill"
          fallback={CircleArrowDown}
          {...look}
        />
      ) : null}
      {video ? (
        <SFIcon name="video.fill" fallback={Video} filled {...look} />
      ) : null}
    </>
  )
}

/**
 * A row in an order: the cover, the title on one line (two with very large text) and a quiet line
 * under it. `sign` stands before that line and `end` at the right. The line under the row starts at its words; a list that
 * draws its own passes `line={false}`. `spoken` is what the words are to VoiceOver, which reads them
 * apart from the button at the right.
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
          <View className="flex-row items-center gap-1">
            {sign}
            <Text
              variant="caption"
              className="shrink"
              style={{ color: muted }}
              numberOfLines={1}
              maxFontSizeMultiplier={1.5}
            >
              {text}
            </Text>
          </View>
        </View>
        {end ? <View style={{ marginRight: -END_OUT }}>{end}</View> : null}
      </View>
    </View>
  )
}
