// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Pause, Play } from "lucide-react-native"
import { ActivityIndicator, Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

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
import { ProgressRing, pressEpisode, useEpisodeStatus } from "./PlayButton"
import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"
import { useEpisodeSpeed } from "./useListenSpeed"
import { TILE_MAX_SCALE } from "./useTileScale"

/** The disc of the play button. Its touch area is 44 and ends at the cover's corner. */
const DISC = 32

/**
 * One episode of New's grid: its cover with a small play button in the corner, a ring around that
 * for what was heard, then when it came and how long it is, the title on up to three lines and the
 * show. A played one is dimmed. A tap opens the episode (EpisodePeek), holding lifts its preview.
 */
export function LatestTile({ tile, size }: { tile: Tile; size: number }) {
  const { episode, show, played } = tile
  const primary = useCSSVariable("--color-primary") as string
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
        accessibilityLabel={`${status === "playing" ? "Pause" : "Play"} ${episode.title}`}
        onPress={() => pressEpisode(episode, show, status)}
      >
        {/* On a disc in the page's colour, so that it reads on any cover. */}
        <View
          className="bg-background/85 items-center justify-center rounded-full"
          style={{ width: DISC, height: DISC }}
        >
          {progress === null ? null : (
            <ProgressRing fraction={progress} size={DISC} color={primary} />
          )}
          {status === "buffering" ? (
            <ActivityIndicator
              size="small"
              color={primary}
              accessibilityLabel="Buffering"
            />
          ) : (
            <SFIcon
              name={status === "playing" ? "pause.fill" : "play.fill"}
              size={13}
              color={primary}
              fallback={status === "playing" ? Pause : Play}
              filled
            />
          )}
        </View>
      </Pressable>
    </View>
  )
}
