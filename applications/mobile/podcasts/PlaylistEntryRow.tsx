// LOFI-FORK: a row of a playlist that Mo filled (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Alert } from "react-native"

import {
  addToPlaylist,
  removeFromPlaylist,
  saveItemOrder,
} from "@/modules/podcasts/dbPlaylists"
import { handOverEpisode } from "@/modules/podcasts/libraryQuery"
import { type PlaylistEntry } from "@/modules/podcasts/manualPlaylist"
import { readableError } from "@/modules/podcasts/nativeError"
import { entryDetails } from "@/modules/podcasts/playlistLook"
import { episodeHref, previewHref, pushOnce } from "@/modules/podcasts/routes"

import { ChosenGround } from "./ChosenGround"
import { type Beside } from "./ListPage"
import { PlaylistRowSwipe } from "./QueueRowSwipe"
import { OrderRowLook } from "./RowLook"
import { useMinuteNow } from "./useMinuteNow"

/**
 * Takes an episode out of a playlist, and gives back what puts it in again at its place: `order` is
 * the playlist as it was.
 */
export function takeOut(
  playlistId: string,
  { episode, show }: PlaylistEntry,
  order: readonly string[],
): () => void {
  const tell = (title: string) => (cause: unknown) =>
    Alert.alert(title, readableError(cause))
  removeFromPlaylist(playlistId, episode.id).catch(
    tell("The Episode Couldn’t Be Removed"),
  )
  return () => {
    addToPlaylist(playlistId, episode, show)
      .then(() => saveItemOrder(playlistId, order))
      .catch(tell("The Episode Couldn’t Be Put Back"))
  }
}

/**
 * One episode of the playlist: its cover, its name and its show. A tap opens it, a swipe to the
 * right plays it next, one to the left takes it out, and holding it opens the menu.
 */
export function PlaylistEntryRow({
  playlistId,
  entry,
  beside,
  onRemove,
}: {
  playlistId: string
  entry: PlaylistEntry
  beside: Beside | undefined
  /** Gives back what undoes it. */
  onRemove: () => () => void
}) {
  const router = useRouter()
  const segments = useSegments()
  const now = useMinuteNow()
  const { episode, show, inLibrary } = entry

  function open() {
    if (inLibrary) {
      if (beside) beside.onChoose(episode.id)
      else {
        // The page opens with this episode instead of a spinner, then reads it again.
        handOverEpisode(episode)
        const from = `playlist:${playlistId}` as const
        pushOnce(router, episodeHref(segments, episode.id, from))
      }
    } else if (show) {
      pushOnce(
        router,
        previewHref(segments, show.feedUrl, {
          guid: episode.guid,
          audioUrl: episode.audioUrl,
        }),
      )
    }
  }

  return (
    <ChosenGround chosen={episode.id === beside?.chosen}>
      <PlaylistRowSwipe
        episode={episode}
        show={show}
        inLibrary={inLibrary}
        // A show that was unfollowed before it came in here has no feed to open.
        onOpen={inLibrary || show?.feedUrl ? open : undefined}
        onRemove={onRemove}
      >
        <OrderRowLook
          uri={episode.imageUrl ?? show?.imageUrl ?? null}
          title={episode.title}
          text={entryDetails(entry, now)}
        />
      </PlaylistRowSwipe>
    </ChosenGround>
  )
}
