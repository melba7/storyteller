// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { previewHref, pushOnce } from "@/modules/podcasts/routes"
import { type ChartEpisode } from "@/modules/podcasts/topEpisodes"
import { chartPreview, trendingLine } from "@/modules/podcasts/trendingEpisode"

import { EpisodeMenu } from "./EpisodeMenu"
import { PressableScale } from "./PressableScale"
import {
  RESULT_WORDS,
  ResultLine,
  ResultWords,
  useResultHeight,
} from "./ResultRow"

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
 * An episode that is not in Mo's library, drawn as a result of Search is (ResultRow.tsx): the
 * cover, the title on up to two lines, then how long ago and how long ("20h ago · 3h 33m") with
 * an "E" for an explicit one, and "..." when the lookup gave the episode's audio. A tap opens the
 * show's preview at that episode, where it plays, and the show can be followed. A faint line stands
 * under every row but the last of its group. `line` replaces the quiet line.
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
  const height = useResultHeight()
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
        style={{ ...RESULT_WORDS, flex: 1 }}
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
        <ResultWords
          imageUrl={episode.imageUrl}
          title={episode.title}
          line={line}
          mark={episode.explicit ? <ExplicitMark /> : null}
        />
      </PressableScale>
      {preview ? (
        // The dots end where the row ends; the area around them reaches past it.
        <View style={{ marginRight: -12 }}>
          <EpisodeMenu episode={preview.episode} show={preview.show} />
        </View>
      ) : null}
      {last ? null : <ResultLine />}
    </View>
  )
}
