// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Link, useRouter, useSegments } from "expo-router"
import { type ReactElement } from "react"
import { type AccessibilityProps, View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { SpokenTile } from "@/apple-look/SpokenTile"
import { Text } from "@/components/ui/text"
import {
  type TilePreview,
  peekSize,
  tileActions,
} from "@/modules/podcasts/latestShelf"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { episodeHref, showHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { starAction } from "./EpisodeMenu"
import { pressEpisode } from "./PlayButton"
import { addToUpNext } from "./useUpNext"

/** The peek's text grows with the system text size only this far, so it stays inside the card. */
const MAX_SCALE = 1.1

/**
 * The card a long press lifts: the art beside the show and the age, then the whole title and
 * the start of the notes.
 */
function PeekCard({
  imageUrl,
  preview,
}: {
  imageUrl: string | null
  preview: TilePreview
}) {
  return (
    <View className="bg-background flex-1 overflow-hidden p-4">
      <View className="flex-row items-center gap-3">
        <Artwork uri={imageUrl} size={72} className="rounded-lg" />
        <View className="flex-1 gap-0.5">
          {preview.showTitle ? (
            <Text
              maxFontSizeMultiplier={MAX_SCALE}
              className="text-[15px] leading-5 font-semibold"
              numberOfLines={2}
            >
              {preview.showTitle}
            </Text>
          ) : null}
          {preview.meta ? (
            <Text
              maxFontSizeMultiplier={MAX_SCALE}
              className="text-muted-foreground text-[13px] leading-[18px] font-semibold"
              numberOfLines={1}
            >
              {preview.meta}
            </Text>
          ) : null}
        </View>
      </View>
      <Text
        maxFontSizeMultiplier={MAX_SCALE}
        className="mt-3 text-[20px] leading-6 font-bold"
        numberOfLines={4}
      >
        {preview.title}
      </Text>
      {preview.snippet ? (
        <Text
          maxFontSizeMultiplier={MAX_SCALE}
          className="text-muted-foreground mt-2 text-[15px] leading-5"
          numberOfLines={6}
        >
          {preview.snippet}
        </Text>
      ) : null}
    </View>
  )
}

/**
 * Holding a tile lifts a preview card (Apple's peek) with the whole title and the start of the
 * notes, over a menu of Play, Play Next, Play Last, Save, Go to Episode and Go to Show. A plain
 * tap opens the episode. `children` is the tile.
 */
export function EpisodePeek({
  episode,
  show,
  imageUrl,
  preview,
  children,
}: {
  episode: StoredEpisode
  show: Show | null
  imageUrl: string | null
  preview: TilePreview
  children: ReactElement<AccessibilityProps>
}) {
  const router = useRouter()
  const segments = useSegments()
  const handlers: Record<string, () => void> = {
    play: () => pressEpisode(episode, show, "idle"),
    next: () => addToUpNext(episode, show, "next"),
    last: () => addToUpNext(episode, show, "last"),
    save: starAction(episode).onPress,
    episode: () => router.push(episodeHref(segments, episode.id)),
    show: () => router.push(showHref(segments, episode.showId)),
  }
  return (
    <SpokenTile tile={children}>
      <Link href={episodeHref(segments, episode.id)} asChild>
        <Link.Trigger>{children}</Link.Trigger>
        <Link.Preview style={peekSize(preview)}>
          <PeekCard imageUrl={imageUrl} preview={preview} />
        </Link.Preview>
        <Link.Menu>
          {tileActions({ starred: episode.starredAt !== null }).map((item) => (
            <Link.MenuAction
              key={item.id}
              title={item.title}
              icon={item.icon as SFSymbol}
              onPress={() => handlers[item.id]?.()}
            />
          ))}
        </Link.Menu>
      </Link>
    </SpokenTile>
  )
}
