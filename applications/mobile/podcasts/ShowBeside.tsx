// LOFI-FORK: the head of a show's page on a phone on its side (see docs/POLISH-DESIGN.md, FORK.md).
import { Link } from "expo-router"
import { type ReactNode } from "react"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { COVER_SHADOW, RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { type ShowBeside as Place } from "@/modules/podcasts/showPage"

import { Artwork } from "./Artwork"

/**
 * The whole cover at the left, and at its right the show's name over `children`: the buttons, the
 * words and the facts. They stand in the cover's middle while they are less high than it.
 */
export function ShowBeside({
  picture,
  title,
  place: { side, top, gap },
  children,
}: {
  picture: string | null
  title: string
  place: Place
  children: ReactNode
}) {
  const tone = useTone()
  return (
    <View className="flex-row" style={{ gap, paddingTop: top }}>
      <View
        className="self-start"
        style={{ borderRadius: RADIUS.picture, boxShadow: COVER_SHADOW }}
        aria-hidden
      >
        <Link.AppleZoomTarget>
          <Artwork uri={picture} size={side} className="rounded-[10px]" />
        </Link.AppleZoomTarget>
      </View>
      <View className="flex-1 justify-center" style={{ minHeight: side }}>
        {title ? (
          <Text
            variant="pageTitle"
            style={{ color: tone.ink, paddingBottom: 14 }}
            numberOfLines={2}
            accessibilityRole="header"
          >
            {title}
          </Text>
        ) : null}
        {children}
      </View>
    </View>
  )
}
