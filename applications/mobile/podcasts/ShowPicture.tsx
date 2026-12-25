// LOFI-FORK: the picture at the top of a show's page (see docs/POLISH-DESIGN.md, FORK.md).
import { Link } from "expo-router"
import { FileAudio, Podcast } from "lucide-react-native"
import { useMemo, useState } from "react"
import { PixelRatio, View } from "react-native"

import { SizedImage } from "@/apple-look/SizedImage"
import { useTone } from "@/apple-look/Tone"
import { type Rgb } from "@/apple-look/tone"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { artworkSources, nextSource } from "@/modules/podcasts/artworkSource"
import { LOCAL_ARTWORK } from "@/modules/podcasts/localFiles"
import { MELT_LEFT, type ShowTop, melt } from "@/modules/podcasts/showPage"

import { usePageFrame } from "./usePageFrame"

/** How much of the picture's width melts at its right, in the left half of the open phone. */
const MELT_RIGHT = 0.19

/**
 * The show's cover from edge to edge, behind the clock and the buttons. It has no lower edge: the
 * page's colour lies over it and gets solid downwards, and with `beside` (the left half of the open
 * phone) to the right too. A show whose cover is missing or can't be loaded has its name there.
 */
export function ShowPicture({
  picture,
  title,
  page,
  top,
  start,
  beside,
}: {
  picture: string | null
  title: string
  page: Rgb
  top: ShowTop
  /** Beside a strip of buttons at the left it starts so far from the edge, and melts there. */
  start: number
  beside: boolean
}) {
  const { side, from, to } = top
  const steps = melt(page)
  const scale = PixelRatio.get()
  const own = picture === LOCAL_ARTWORK
  const sources = useMemo(
    () => artworkSources(own ? null : picture, side, scale),
    [own, picture, side, scale],
  )
  // Counted for one picture only, so another one starts at its first address again.
  const [failed, setFailed] = useState({ picture, count: 0 })
  const count = failed.picture === picture ? failed.count : 0
  const source = sources[nextSource(sources, count - 1)]
  if (!source || count >= sources.length)
    return <NoPicture own={own} title={title} height={to} pill={top.pill} />
  return (
    <View
      style={{ width: side, height: to, marginLeft: start, overflow: "hidden" }}
    >
      <Link.AppleZoomTarget>
        <View style={{ width: side, height: side }}>
          <SizedImage
            source={{ uri: source }}
            recyclingKey={picture}
            onError={() => setFailed({ picture, count: count + 1 })}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
            accessibilityIgnoresInvertColors
          />
        </View>
      </Link.AppleZoomTarget>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: from,
          left: 0,
          right: 0,
          height: to - from,
          backgroundImage: `linear-gradient(180deg, ${steps})`,
        }}
      />
      {start > 0 ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            bottom: 0,
            width: MELT_LEFT,
            backgroundImage: `linear-gradient(270deg, ${steps})`,
          }}
        />
      ) : null}
      {beside ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            width: Math.round(side * MELT_RIGHT),
            backgroundImage: `linear-gradient(90deg, ${steps})`,
          }}
        />
      ) : null}
    </View>
  )
}

/** The name in the picture's place, in the middle of the page's own room over the pill. */
function NoPicture({
  own,
  title,
  height,
  pill,
}: {
  own: boolean
  title: string
  height: number
  pill: number
}) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  return (
    <View style={{ height }}>
      <View
        className="items-center justify-center gap-4 pt-10"
        style={{ height: pill, paddingLeft: left, paddingRight: right }}
      >
        <Icon as={own ? FileAudio : Podcast} size={72} color={tone.quiet} />
        <Text
          variant="pageTitle"
          className="text-center"
          style={{ color: tone.ink }}
          numberOfLines={4}
        >
          {title}
        </Text>
      </View>
    </View>
  )
}
