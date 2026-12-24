// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Link } from "expo-router"
import { View } from "react-native"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { showHeaderSide } from "@/modules/podcasts/pageFrame"

import { Artwork } from "./Artwork"
import { RowsSkeleton } from "./RowsSkeleton"

/**
 * A preview while its feed is read, when the tile that opened it gave its picture: the picture
 * stands where the header's will (podcasts/ShowHeader.tsx), so the zoom lands on a cover and it
 * stays put when the episodes come.
 */
export function PreviewLoading({ image }: { image: string }) {
  const { width, height } = useWindowFrame()
  const side = showHeaderSide(width, height)
  return (
    <View className="bg-background flex-1 overflow-hidden">
      <View style={{ width, height: side, alignItems: "center" }}>
        <Link.AppleZoomTarget>
          <Artwork uri={image} size={side} className="rounded-none border-0" />
        </Link.AppleZoomTarget>
      </View>
      <RowsSkeleton place="page" episodes />
    </View>
  )
}
