// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Link, useRouter, useSegments } from "expo-router"
import { type ReactElement } from "react"
import { View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { Text } from "@/components/ui/text"
import { type TilePreview, tileActions } from "@/modules/podcasts/latestShelf"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { episodeHref, showHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { starAction } from "./EpisodeMenu"
import { pressEpisode } from "./PlayButton"
import { addToUpNext } from "./useUpNext"

/** The size of the peek card; it shows the whole title and the start of the notes. */
const PEEK_SIZE = { width: 320, height: 380 }

/** The card a long press lifts: the art, the show, the whole title, the length and the notes. */
function PeekCard({
  imageUrl,
  preview,
}: {
  imageUrl: string | null
  preview: TilePreview
}) {
  return (
    <View className="bg-background flex-1 gap-3 p-4">
      <Artwork uri={imageUrl} size={96} className="rounded-[10px]" />
      <View className="gap-1">
        {preview.showTitle ? (
          <Text
            className="text-muted-foreground text-[13px] font-semibold uppercase"
            numberOfLines={1}
          >
            {preview.showTitle}
          </Text>
        ) : null}
        <Text className="text-xl font-bold" numberOfLines={5}>
          {preview.title}
        </Text>
        {preview.meta ? (
          <Text className="text-muted-foreground text-[13px]">
            {preview.meta}
          </Text>
        ) : null}
      </View>
      {preview.snippet ? (
        <Text className="text-[15px]" numberOfLines={6}>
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
  children: ReactElement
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
    <Link href={episodeHref(segments, episode.id)} asChild>
      <Link.Trigger>{children}</Link.Trigger>
      <Link.Preview style={PEEK_SIZE}>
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
  )
}
