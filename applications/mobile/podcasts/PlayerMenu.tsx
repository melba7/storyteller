// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useRouter } from "expo-router"
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react"

import { MenuDots } from "@/apple-look/player/PlayerBars"
import { Menu } from "@/components/ui/menu"
import { setStarred } from "@/modules/podcasts/dbEpisodes"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { handOverEpisode } from "@/modules/podcasts/libraryQuery"
import { markPlayed, player } from "@/modules/podcasts/playerInstance"
import { playerMenuActions } from "@/modules/podcasts/playerMenuActions"
import { isPreviewId } from "@/modules/podcasts/preview"
import {
  episodeHref,
  previewHref,
  settingsHref,
  showHref,
} from "@/modules/podcasts/routes"
import { episodeShare, placeShare } from "@/modules/podcasts/share"

import { shareContent } from "./ShareButton"
import { chooseAndAddToPlaylist } from "./addToPlaylist"
import { addBookmarkHere } from "./bookmarkHere"
import { useEpisode } from "./hooks"
import { type PlayerPanel } from "./playerPanel"
import { useAdFindingLine } from "./useAdFindingLine"
import { chapterActions, useChapters } from "./useChapters"
import { confirmClear, useUpNext } from "./useUpNext"

/**
 * The "…" in the strip, or at the right of the title. The actions are built in playerMenuActions.
 * At their head stands what ad finding came to.
 */
export function PlayerMenu({
  onPanel,
  onClose,
}: {
  onPanel: (panel: PlayerPanel) => void
  /** Leaves the player. */
  onClose: () => void
}) {
  const router = useRouter()
  // The player is a modal, so its own segments name no tab: use the tab you were in.
  const tab = lastTabSegments()[0]
  const segments = useMemo(() => (tab ? [tab] : []), [tab])
  // The episode and the show are read as they are, so the menu is not built again on a tick.
  const episode = useSyncExternalStore(
    player.subscribe,
    () => player.getView().episode,
  )
  const show = useSyncExternalStore(
    player.subscribe,
    () => player.getView().show,
  )
  const id = episode?.id ?? ""
  const stored = useEpisode(id).data
  // A row that is read again must not build the menu again: it is only handed to its page.
  const row = useRef(stored)
  useEffect(() => {
    row.current = stored
  }, [stored])
  const chapters = useChapters(id)
  const preview = isPreviewId(id)
  const saved = (stored?.starredAt ?? null) !== null
  const played = stored?.played ?? false
  const hasChapters = chapters.length > 0
  const queued = useUpNext().length
  const adLine = useAdFindingLine({ id }, show)

  // The actions stay the same object until something they show changes, so the menu is not sent
  // to SwiftUI again on every tick. The time to share from is read when the action is chosen.
  const actions = useMemo(() => {
    if (!episode) return null
    // Leave the player, then open the page in the tab you were in before the player (see lastTab).
    function leaveTo(href: Parameters<typeof router.push>[0]) {
      onClose()
      router.push(href)
    }
    return playerMenuActions({
      adLine,
      preview,
      saved,
      played,
      hasChapters,
      hasShow: show !== null && show !== undefined,
      hasQueue: queued > 0,
      on: {
        save: () => {
          setStarred([id], !saved).catch((cause: unknown) =>
            console.warn("Couldn't change the episode's save", cause),
          )
        },
        share: () =>
          void shareContent(() => {
            const now = player.getView()
            return now.episode ? episodeShare(now.episode, now.show) : null
          }),
        shareFrom: () =>
          void shareContent(() => {
            const now = player.getView()
            return now.episode
              ? placeShare(now.episode, now.show, now.position)
              : null
          }),
        playlist: () => void chooseAndAddToPlaylist(episode, show),
        episode: () => {
          if (row.current) handOverEpisode(row.current)
          leaveTo(episodeHref(segments, id))
        },
        show: () => {
          if (!show) return
          leaveTo(
            preview
              ? previewHref(segments, show.feedUrl)
              : showHref(segments, show.id),
          )
        },
        allChapters: () => onPanel("chapters"),
        previousChapter: () => chapterActions.previous(),
        nextChapter: () => chapterActions.next(),
        notes: () => onPanel("notes"),
        addBookmark: addBookmarkHere,
        allBookmarks: () => onPanel("bookmarks"),
        played: () => {
          markPlayed([id], !played).catch((cause: unknown) =>
            console.warn("Couldn't change the episode's played mark", cause),
          )
        },
        settings: () => {
          if (show) leaveTo(settingsHref(segments, show.id))
        },
        clearQueue: () => confirmClear(queued),
      },
    })
  }, [
    episode,
    show,
    id,
    adLine,
    preview,
    saved,
    played,
    hasChapters,
    queued,
    router,
    segments,
    onPanel,
    onClose,
  ])

  if (!actions) return null
  return (
    <Menu actions={actions}>
      <MenuDots accessibilityLabel="More: save, share, playlist, add a bookmark, go to the episode or show, chapters, notes, bookmarks, mark as played, show settings, clear Up Next" />
    </Menu>
  )
}
