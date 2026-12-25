// LOFI-FORK: the podcasts section's Up Next rows (see FORK.md).
import { type ReactNode } from "react"
import { Pressable } from "react-native"

import { Podcasts, type UpNextItem } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { HOLDS } from "@/modules/podcasts/ownSwipeView"
import { episodeFromQueueItem } from "@/modules/podcasts/playback"
import { timedPress } from "@/modules/podcasts/routes"
import { rowActions } from "@/modules/podcasts/rowSwipe"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { useEpisodeMenu } from "./EpisodeMenu"
import { EpisodeRowSwipe } from "./EpisodeRowSwipe"
import { playQueued } from "./QueueRow"
import { openHeldMenu } from "./heldMenu"
import { moveToEnd } from "./useUpNext"

/**
 * Around the content of a row of Up Next, on its page and in the player: a swipe to the right
 * downloads the episode (or removes its download), one to the left takes it out of Up Next, and
 * holding the row opens the one episode menu, which starts with the same two. A tap calls `onOpen`.
 */
export function QueueRowSwipe({
  item,
  episode,
  onOpen,
  children,
}: {
  item: UpNextItem
  /** Undefined while it is read, null when the library no longer has it. */
  episode: StoredEpisode | null | undefined
  /** Left out for an episode that has no page to open. */
  onOpen?: (() => void) | undefined
  children: ReactNode
}) {
  const known = episode ?? episodeFromQueueItem(item)
  const menu = useEpisodeMenu(known, null, {
    upNext: true,
    stored: episode !== null,
    here: { episode: onOpen === undefined },
    onChoose: onOpen,
  })
  function select(id: string) {
    if (id === "play") void playQueued(item)
    else if (id === "next" || id === "last") moveToEnd(item, id)
    else if (id === "open") onOpen?.()
    else menu.select(id)
  }
  const row = (
    <Pressable
      className="h-full"
      accessibilityRole="button"
      accessibilityLabel={item.title}
      disabled={!onOpen && HOLDS}
      {...(onOpen ? { onPress: timedPress(onOpen) } : {})}
      {...(HOLDS
        ? {}
        : { onLongPress: () => openHeldMenu(item.title, menu.layout, select) })}
    >
      {children}
    </Pressable>
  )
  if (Podcasts === null) return row
  return (
    <EpisodeRowSwipe
      actions={rowActions({
        played: known.played,
        preview: false,
        upNext: true,
        download: menu.download,
      })}
      enabled
      onAction={(action) => select(action.id)}
      hold={{ entries: layoutEntries(menu.layout), onSelect: select }}
    >
      {row}
    </EpisodeRowSwipe>
  )
}
