// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { randomUUID } from "expo-crypto"
import { ListPlus } from "lucide-react-native"
import { Alert } from "react-native"

import { showToast } from "@/apple-look/Toast"
import {
  addToPlaylist,
  listPlaylists,
  nextPlaylistPosition,
  playlistsHolding,
  removeFromPlaylist,
  savePlaylist,
} from "@/modules/podcasts/dbPlaylists"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { newPlaylist } from "@/modules/podcasts/playlists"

const SYMBOL = { name: "text.badge.plus", fallback: ListPlus } as const

function tell(cause: unknown) {
  Alert.alert("The Episode Couldn’t Be Added", readableError(cause))
}

/** Asks for a name and makes an empty playlist to fill by hand; `then` gets its id and that name. */
export function askNewPlaylist(then: (id: string, title: string) => void) {
  Alert.prompt(
    "New Playlist",
    "What should it be called?",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Create",
        onPress: (name?: string) => {
          const title = name?.trim() ?? ""
          if (title === "") return
          nextPlaylistPosition()
            .then(async (position) => {
              const playlist = {
                ...newPlaylist(randomUUID(), position, Date.now(), "manual"),
                title,
              }
              await savePlaylist(playlist)
              then(playlist.id, title)
            })
            .catch(tell)
        },
      },
    ],
    "plain-text",
  )
}

/**
 * Asks which of your own playlists an episode goes into (or makes a new one) and adds it. The
 * episode may come from a show you don't follow: enough of it is kept to play it.
 */
export async function chooseAndAddToPlaylist(
  episode: StoredEpisode,
  show: Show | null,
) {
  try {
    const holding = await playlistsHolding(episode.id)
    const mine = (await listPlaylists()).filter((p) => p.kind === "manual")
    const add = (id: string, title: string) => {
      if (holding.has(id)) {
        showToast({ text: `Already in ${title}`, symbol: SYMBOL })
        return
      }
      addToPlaylist(id, episode, show).then(
        () =>
          showToast({
            text: `Added to ${title}`,
            symbol: SYMBOL,
            undo: () => void removeFromPlaylist(id, episode.id).catch(tell),
          }),
        tell,
      )
    }
    Alert.alert("Add to Playlist", episode.title, [
      ...mine.map((playlist) => ({
        text: holding.has(playlist.id)
          ? `${playlist.title} (already in it)`
          : playlist.title,
        onPress: () => add(playlist.id, playlist.title),
      })),
      { text: "New Playlist…", onPress: () => askNewPlaylist(add) },
      { text: "Cancel", style: "cancel" as const },
    ])
  } catch (cause) {
    tell(cause)
  }
}
