// LOFI-FORK: a playlist's picture (see FORK.md).
import { View } from "react-native"

import { RADIUS } from "@/apple-look/look"

import { Artwork } from "./Artwork"

/** How large it stands beside a playlist's facts. */
export const PLAYLIST_COVER = 96

/** Four covers in one square, or the first one alone when there are fewer than four. */
export function PlaylistCover({ covers }: { covers: readonly string[] }) {
  const [first = null] = covers
  if (covers.length < 4) return <Artwork uri={first} size={PLAYLIST_COVER} />
  return (
    <View
      className="flex-row flex-wrap overflow-hidden"
      style={{
        width: PLAYLIST_COVER,
        height: PLAYLIST_COVER,
        borderRadius: RADIUS.smallCover,
      }}
    >
      {covers.slice(0, 4).map((uri) => (
        <Artwork
          key={uri}
          uri={uri}
          size={PLAYLIST_COVER / 2}
          className="rounded-none border-0"
        />
      ))}
    </View>
  )
}
