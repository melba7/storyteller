// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { PlayCircle } from "@/apple-look/PlayCircle"
import { SPACE } from "@/apple-look/look"
import { PLAY_LINE, playLineWords } from "@/apple-look/tileRules"
import { useFontScale } from "@/apple-look/useFontScale"
import { Text } from "@/components/ui/text"
import { capsuleLook } from "@/modules/podcasts/episodeRowLook"
import {
  type LatestTile as Tile,
  lineBeside,
  tileLine,
} from "@/modules/podcasts/latestShelf"

import { Artwork } from "./Artwork"
import { EpisodePeek } from "./EpisodePeek"
import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { PressableScale } from "./PressableScale"
import { tap } from "./haptics"
import { useEpisodeSpeed } from "./useListenSpeed"
import { useMinuteNow } from "./useMinuteNow"
import { TILE_MAX_SCALE } from "./useTileScale"

/**
 * One episode of New's grid: its cover, a line that says when it came and how long it is and ends
 * with a small play button, which has a ring for what was heard, and the title on up to three lines.
 * The cover says whose it is; the show's name is in the words for VoiceOver and in the preview. A
 * played one is dimmed. A tap opens the episode (EpisodePeek), holding lifts its preview.
 */
export function LatestTile({ tile, size }: { tile: Tile; size: number }) {
  const { episode, show, played } = tile
  const status = useEpisodeStatus(episode.id)
  const speed = useEpisodeSpeed(episode, show)
  const { progress } = capsuleLook(episode, speed)
  const now = useMinuteNow()
  const line = progress === null ? tile.eyebrow : tileLine(episode, now, speed)
  const fontScale = useFontScale()
  const title =
    status !== "idle" ? "text-primary" : played ? "text-muted-foreground" : ""
  return (
    <View style={{ width: size }}>
      <EpisodePeek
        episode={episode}
        show={show}
        imageUrl={tile.imageUrl}
        from="latest"
      >
        <PressableScale
          size="tile"
          accessibilityRole="button"
          accessibilityLabel={[
            tile.title,
            tile.showTitle,
            line,
            played ? "Played" : "",
          ]
            .filter((part) => part !== "")
            .join(", ")}
        >
          <View style={{ opacity: played ? 0.5 : 1 }}>
            <Artwork uri={tile.imageUrl} size={size} />
          </View>
          <View style={{ marginTop: SPACE.underCover, gap: PLAY_LINE.title }}>
            <View style={LINE}>
              <Text
                variant="date"
                className="text-muted-foreground"
                numberOfLines={1}
                maxFontSizeMultiplier={TILE_MAX_SCALE}
              >
                {lineBeside(
                  line,
                  playLineWords(size),
                  Math.min(TILE_MAX_SCALE, fontScale),
                )}
              </Text>
            </View>
            <Text
              variant="coverName"
              className={title}
              numberOfLines={3}
              maxFontSizeMultiplier={TILE_MAX_SCALE}
            >
              {tile.title}
            </Text>
          </View>
        </PressableScale>
      </EpisodePeek>
      <PlayCircle
        under={size}
        glyph={status === "idle" ? "play" : "pause"}
        part={progress}
        // A loading one is paused by a tap, as the symbol says.
        label={`${status === "idle" ? "Play" : "Pause"} ${episode.title}`}
        onPress={() => {
          tap()
          pressEpisode(episode, show, status)
        }}
      />
    </View>
  )
}

/** The line under the cover, as high as the disc at its end. */
const LINE = {
  minHeight: PLAY_LINE.height,
  justifyContent: "center",
  paddingRight: PLAY_LINE.height + PLAY_LINE.gap,
} as const
