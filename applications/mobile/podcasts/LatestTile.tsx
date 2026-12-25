// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pressable, View } from "react-native"

import { CornerFace } from "@/apple-look/books/CarryOnButton"
import { BUTTON, SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { capsuleLook } from "@/modules/podcasts/episodeRowLook"
import {
  type LatestTile as Tile,
  tileLine,
} from "@/modules/podcasts/latestShelf"
import { minuteNow } from "@/modules/podcasts/sameProps"

import { Artwork } from "./Artwork"
import { EpisodePeek } from "./EpisodePeek"
import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { PressableScale } from "./PressableScale"
import { useEpisodeSpeed } from "./useListenSpeed"
import { TILE_MAX_SCALE } from "./useTileScale"

/**
 * One episode of New's grid: its cover with a small play button in the corner, a ring around that
 * for what was heard, then when it came and how long it is, the title on up to three lines and the
 * show. A played one is dimmed. A tap opens the episode (EpisodePeek), holding lifts its preview.
 */
export function LatestTile({ tile, size }: { tile: Tile; size: number }) {
  const { episode, show, played } = tile
  const status = useEpisodeStatus(episode.id)
  const speed = useEpisodeSpeed(episode, show)
  const { progress } = capsuleLook(episode, speed)
  const line =
    progress === null ? tile.eyebrow : tileLine(episode, minuteNow(), speed)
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
            <Artwork
              uri={tile.imageUrl}
              size={size}
              className="rounded-[6px] border-0"
            />
          </View>
          <View style={{ marginTop: SPACE.underCover, gap: 1 }}>
            {line ? (
              <Text
                variant="date"
                className="text-muted-foreground"
                numberOfLines={1}
                maxFontSizeMultiplier={TILE_MAX_SCALE}
              >
                {line}
              </Text>
            ) : null}
            <Text
              variant="coverName"
              className={title}
              numberOfLines={3}
              maxFontSizeMultiplier={TILE_MAX_SCALE}
            >
              {tile.title}
            </Text>
            {tile.showTitle ? (
              <Text
                variant="caption"
                className="text-muted-foreground"
                numberOfLines={1}
                maxFontSizeMultiplier={TILE_MAX_SCALE}
              >
                {tile.showTitle}
              </Text>
            ) : null}
          </View>
        </PressableScale>
      </EpisodePeek>
      <Pressable
        className="absolute items-center justify-center active:opacity-60"
        style={{
          left: size - BUTTON.touch,
          top: size - BUTTON.touch,
          width: BUTTON.touch,
          height: BUTTON.touch,
        }}
        accessibilityRole="button"
        // A loading one is paused by a tap, as the symbol says.
        accessibilityLabel={`${status === "idle" ? "Play" : "Pause"} ${episode.title}`}
        onPress={() => pressEpisode(episode, show, status)}
      >
        <CornerFace
          glyph={status === "idle" ? "play" : "pause"}
          part={progress}
        />
      </Pressable>
    </View>
  )
}
