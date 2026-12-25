// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { StyleSheet, View } from "react-native"

import { Skeleton } from "@/apple-look/Skeleton"
import { RADIUS, SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { previewHref, pushOnce } from "@/modules/podcasts/routes"
import { type ChartEpisode } from "@/modules/podcasts/topEpisodes"
import { chartPreview, trendingLine } from "@/modules/podcasts/trendingEpisode"

import { Artwork } from "./Artwork"
import { EpisodeMenu } from "./EpisodeMenu"
import { PressableScale } from "./PressableScale"
import { TILE_MAX_SCALE, useTileScale } from "./useTileScale"

/** The side of a row's cover. */
const TRENDING_COVER = 62
/** A title of two lines and the quiet line under it, as high as their text styles are. */
const WORDS = 2 * 17.88 + 17.88 + 2
/** What a row keeps free over and under itself. */
const AROUND = 11

/** How high a row is: all of them the same, so that a shelf of them never moves. */
export function useTrendingRowHeight(): number {
  const words = WORDS * useTileScale()
  return Math.ceil(Math.max(TRENDING_COVER, words)) + 2 * AROUND
}

/** The shape of a row, for a `SkeletonGroup`. */
export function TrendingShape() {
  const height = useTrendingRowHeight()
  return (
    <View
      className="flex-row items-center"
      style={{ height, gap: SPACE.besidePicture }}
    >
      <Skeleton
        width={TRENDING_COVER}
        height={TRENDING_COVER}
        radius={RADIUS.smallCover}
      />
      <View className="flex-1 gap-2">
        <Skeleton width="80%" height={12} radius={6} />
        <Skeleton width="50%" height={10} radius={5} />
      </View>
    </View>
  )
}

/** Apple's small grey "E" for an explicit episode. */
function ExplicitMark() {
  return (
    <View
      accessible={false}
      className="bg-muted-foreground items-center justify-center rounded-[3px]"
      style={{ width: 14, height: 14 }}
    >
      <Text
        maxFontSizeMultiplier={1}
        className="text-background font-bold"
        style={{ fontSize: 10, lineHeight: 12 }}
      >
        E
      </Text>
    </View>
  )
}

/**
 * An episode that is not in Mo's library, as Apple's chart draws it: the cover, the title on up to
 * two lines, then how long ago and how long ("20h ago · 3 h 33 min") with an "E" for an explicit
 * one, and "..." when the lookup gave the episode's audio. A tap opens the show's preview at that
 * episode, where it plays, and the show can be followed. A faint line stands under every row but
 * the last of its group. `line` replaces the quiet line (Search names the show there).
 */
export function TrendingEpisodeRow({
  episode,
  now,
  last,
  line = trendingLine(episode, now),
}: {
  episode: ChartEpisode
  now: number
  last: boolean
  line?: string
}) {
  const router = useRouter()
  const segments = useSegments()
  const height = useTrendingRowHeight()
  const preview = chartPreview(episode)
  return (
    <View className="flex-row items-center" style={{ height }}>
      <PressableScale
        size="row"
        accessibilityRole="button"
        accessibilityLabel={[
          episode.title,
          episode.showName,
          line === episode.showName ? "" : line,
          episode.explicit ? "explicit" : "",
        ]
          .filter((part) => part !== "")
          .join(", ")}
        // The class widens the press area itself; the style only reaches the scaled view inside
        // it. Without the class the press area shrinks to the cover and the text gets no width.
        className="flex-1"
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: SPACE.besidePicture,
        }}
        onPress={() =>
          pushOnce(
            router,
            previewHref(segments, episode.feedUrl, {
              guid: episode.guid ?? null,
              audioUrl: episode.audioUrl ?? null,
              title: episode.title,
            }),
          )
        }
      >
        <Artwork
          uri={episode.imageUrl}
          size={TRENDING_COVER}
          className="rounded-[5px] border-0"
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            variant="cardTitle"
            maxFontSizeMultiplier={TILE_MAX_SCALE}
            numberOfLines={2}
          >
            {episode.title}
          </Text>
          <View className="flex-row items-center gap-1.5">
            <Text
              variant="caption"
              maxFontSizeMultiplier={TILE_MAX_SCALE}
              className="text-muted-foreground shrink"
              numberOfLines={1}
            >
              {line}
            </Text>
            {episode.explicit ? <ExplicitMark /> : null}
          </View>
        </View>
      </PressableScale>
      {preview ? (
        // The dots end where the row ends; the area around them reaches past it.
        <View style={{ marginRight: -12 }}>
          <EpisodeMenu episode={preview.episode} show={preview.show} />
        </View>
      ) : null}
      {last ? null : (
        <View
          pointerEvents="none"
          className="bg-border absolute right-0 bottom-0"
          style={{
            left: TRENDING_COVER + SPACE.besidePicture,
            height: StyleSheet.hairlineWidth,
          }}
        />
      )}
    </View>
  )
}
