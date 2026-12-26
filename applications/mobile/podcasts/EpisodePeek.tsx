// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Link, useSegments } from "expo-router"
import { type ReactElement } from "react"
import { type AccessibilityProps, View } from "react-native"

import { SpokenTile } from "@/apple-look/SpokenTile"
import { Text } from "@/components/ui/text"
import { peekSize, tilePreview } from "@/modules/podcasts/latestShelf"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { handOverEpisode } from "@/modules/podcasts/libraryQuery"
import { type ListSource } from "@/modules/podcasts/listSource"
import { episodeHref, type previewHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { type EpisodeMenuState, useEpisodeMenu } from "./EpisodeMenu"
import { holdMenu } from "./holdMenu"
import { useAfterFirstFrame } from "./useAfterFirstFrame"

/** The peek's text grows with the system text size only this far, so it stays inside the card. */
const MAX_SCALE = 1.2

/**
 * The card that a long press lifts: the picture beside the date and the show, then the whole title
 * and the start of the notes. It is drawn only while it is up, so the notes of a grid's episodes
 * are not read before.
 */
function PeekCard({
  episode,
  show,
  imageUrl,
}: {
  episode: StoredEpisode
  show: Show | null
  imageUrl: string | null
}) {
  const { showTitle, meta, title, snippet } = tilePreview(
    episode,
    show,
    Date.now(),
  )
  return (
    <View className="bg-secondary flex-1 overflow-hidden p-4">
      <View className="flex-row items-center gap-3">
        <Artwork uri={imageUrl} size={64} />
        <View className="flex-1 gap-0.5">
          {meta ? (
            <Text
              variant="date"
              maxFontSizeMultiplier={MAX_SCALE}
              className="text-muted-foreground"
              numberOfLines={1}
            >
              {meta}
            </Text>
          ) : null}
          {showTitle ? (
            <Text
              variant="second"
              maxFontSizeMultiplier={MAX_SCALE}
              numberOfLines={2}
            >
              {showTitle}
            </Text>
          ) : null}
        </View>
      </View>
      <Text
        variant="rowTitle"
        maxFontSizeMultiplier={MAX_SCALE}
        className="mt-3"
        numberOfLines={4}
      >
        {title}
      </Text>
      {snippet ? (
        <Text
          variant="second"
          maxFontSizeMultiplier={MAX_SCALE}
          className="text-muted-foreground mt-1.5"
          numberOfLines={6}
        >
          {snippet}
        </Text>
      ) : null}
    </View>
  )
}

interface Props {
  episode: StoredEpisode
  show: Show | null
  imageUrl: string | null
  from?: ListSource
  /** Where a tap leads for an episode that is not in the library. */
  href?: ReturnType<typeof previewHref>
  children: ReactElement<AccessibilityProps>
}

/**
 * Around an episode's cover. A tap opens the episode, and on the open phone the list `from` stands
 * beside it. Holding it lifts a card with the whole title and the start of the notes over the
 * episode's menu, the same as behind its row's "…". `children` is the cover with its words.
 */
export function EpisodePeek(props: Props) {
  const { episode, show, from } = props
  return <MenuPeek {...props} menu={useEpisodeMenu(episode, show, { from })} />
}

/** The same for a card that has the episode's menu already, for its dots. */
export function MenuPeek({
  episode,
  show,
  imageUrl,
  from,
  href,
  menu,
  children,
}: Props & { menu: EpisodeMenuState }) {
  const segments = useSegments()
  // A menu is some fifteen native views, and a grid has up to thirty covers: they are made a moment
  // later, long before a finger has held one.
  const ready = useAfterFirstFrame()
  return (
    <SpokenTile tile={children}>
      <Link
        href={href ?? episodeHref(segments, episode.id, from)}
        asChild
        // The page opens with this episode instead of loading shapes, then reads it again.
        {...(href ? {} : { onPress: () => handOverEpisode(episode) })}
      >
        <Link.Trigger>{children}</Link.Trigger>
        <Link.Preview style={peekSize(episode.title, episode.notes)}>
          <PeekCard episode={episode} show={show} imageUrl={imageUrl} />
        </Link.Preview>
        <Link.Menu>
          {ready ? holdMenu(menu.layout, menu.select) : null}
        </Link.Menu>
      </Link>
    </SpokenTile>
  )
}
