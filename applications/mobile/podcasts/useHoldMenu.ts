// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"

import { menuLayout } from "@/modules/podcasts/episodeMenuModel"
import { Podcasts } from "@/modules/podcasts/index"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { openPlayer } from "@/modules/podcasts/playerGate"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { isPreviewId } from "@/modules/podcasts/preview"
import { episodeHref, showHref } from "@/modules/podcasts/routes"
import { episodeShare } from "@/modules/podcasts/share"

import {
  archiveAction,
  downloadAction,
  playedAction,
  starAction,
} from "./EpisodeMenu"
import { shareContent } from "./ShareButton"
import { chooseAndAddToPlaylist } from "./addToPlaylist"
import { useDownload } from "./useDownloads"
import { addToUpNext, removeQueued, useQueued } from "./useUpNext"

/** An episode's one menu, for a cover that is held: the same entries as in its row's "…". */
export function useHoldMenu(episode: StoredEpisode, show: Show | null) {
  const router = useRouter()
  const queued = useQueued(episode.id)
  const download = downloadAction(episode, useDownload(episode.id))
  const inPlayer = usePlayerValue((view) => view.episode?.id === episode.id)
  const layout = menuLayout({
    starred: episode.starredAt !== null,
    played: episode.played,
    archived: episode.archived,
    queued: queued !== "",
    preview: isPreviewId(episode.id),
    transcript: inPlayer,
    download: download && {
      title: download.title,
      destructive: download.destructive,
      icon: download.icon,
    },
  })

  function choose(id: string) {
    if (Podcasts === null) return
    const handlers: Record<string, () => void> = {
      save: starAction(episode).onPress,
      share: () => void shareContent(() => episodeShare(episode, show)),
      next: () => addToUpNext(episode, show, "next"),
      last: () => addToUpNext(episode, show, "last"),
      "remove-queued": () => removeQueued(episode.id),
      played: playedAction(episode).onPress,
      episode: () => router.push(episodeHref(lastTabSegments(), episode.id)),
      show: () => router.push(showHref(lastTabSegments(), episode.showId)),
      transcript: () => openPlayer(router, "transcript"),
      playlist: () => void chooseAndAddToPlaylist(episode, show),
      archive: archiveAction(episode).onPress,
      download: () => download?.onPress(),
    }
    handlers[id]?.()
  }

  return { layout, choose }
}
