// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { StyleSheet, View } from "react-native"

import { Text } from "@/components/ui/text"
import { EPISODE_COVER, EPISODE_ROW_HEIGHT } from "@/modules/podcasts/homeLook"
import { previewHref, pushOnce } from "@/modules/podcasts/routes"
import { type ChartEpisode } from "@/modules/podcasts/topEpisodes"
import { chartPreview, trendingLine } from "@/modules/podcasts/trendingEpisode"

import { Artwork } from "./Artwork"
import { EpisodeMenu } from "./EpisodeMenu"
import { PressableScale } from "./PressableScale"

const LINE = { fontSize: 15, lineHeight: 20 }
/**
 * The rows are a fixed 76 pt, so their text may grow only to 1.2 times (3 lines of 24 pt fit).
 * Past that the lines would overlap the next row.
 */
const MAX_SCALE = 1.2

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
 * One trending episode as Apple draws it: the cover, the title on up to two lines, then how long
 * ago and how long ("20h ago · 3 h 33 min") with an "E" for an explicit one, and a "..." menu
 * (Share, Play Next, Play Last) when the lookup gave the episode's audio. A tap opens the show's
 * preview at that episode, where it plays, and the show can be followed, saved or downloaded.
 * A hairline sits under every row but the last of its group.
 */
export function TrendingEpisodeRow({
  episode,
  now,
  last,
}: {
  episode: ChartEpisode
  now: number
  last: boolean
}) {
  const router = useRouter()
  const segments = useSegments()
  const line = trendingLine(episode, now)
  const preview = chartPreview(episode)
  return (
    <View
      className="border-border flex-row items-center"
      style={{
        height: EPISODE_ROW_HEIGHT,
        borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
      }}
    >
      <PressableScale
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
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}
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
          size={EPISODE_COVER}
          className="rounded-[8px]"
        />
        <View style={{ flex: 1 }}>
          <Text
            maxFontSizeMultiplier={MAX_SCALE}
            numberOfLines={2}
            className="font-semibold"
            style={LINE}
          >
            {episode.title}
          </Text>
          <View className="flex-row items-center gap-1.5">
            <Text
              maxFontSizeMultiplier={MAX_SCALE}
              className="text-muted-foreground shrink"
              numberOfLines={1}
              style={LINE}
            >
              {line}
            </Text>
            {episode.explicit ? <ExplicitMark /> : null}
          </View>
        </View>
      </PressableScale>
      {preview ? (
        <EpisodeMenu episode={preview.episode} show={preview.show} />
      ) : (
        <View style={{ width: 8 }} />
      )}
    </View>
  )
}
