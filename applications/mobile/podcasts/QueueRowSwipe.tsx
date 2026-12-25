// LOFI-FORK: the podcasts section's rows in an order that Mo makes (see FORK.md).
import { type ReactNode } from "react"
import { Pressable } from "react-native"

import { Podcasts, type UpNextItem } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { HOLDS } from "@/modules/podcasts/ownSwipeView"
import { episodeFromQueueItem } from "@/modules/podcasts/playback"
import { showFromQueueItem } from "@/modules/podcasts/preview"
import { timedPress } from "@/modules/podcasts/routes"
import { rowActions } from "@/modules/podcasts/rowSwipe"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { type EpisodeMenuState, useEpisodeMenu } from "./EpisodeMenu"
import { EpisodeRowSwipe } from "./EpisodeRowSwipe"
import { playQueued } from "./QueueRow"
import { openHeldMenu } from "./heldMenu"
import { moveToEnd } from "./useUpNext"

/**
 * Around the content of a row of Up Next, on its page and in the player: a swipe to the right
 * downloads the episode (or removes its download), one to the left takes it out of Up Next, and
 * holding the row opens the one episode menu, which starts with the same two. A tap calls `onOpen`,
 * or `onPress` where a tap does something else than the menu's "Go to Episode" (the player's queue
 * plays it).
 */
export function QueueRowSwipe({
  item,
  episode,
  show,
  onOpen,
  onPress = onOpen,
  onShow,
  children,
}: {
  item: UpNextItem
  /** Undefined while it is read, null when the library no longer has it. */
  episode: StoredEpisode | null | undefined
  /** The show in the library. Of one that is not followed the queue knows enough by itself. */
  show: Show | undefined
  /** Left out for an episode that has no page to open. */
  onOpen?: (() => void) | undefined
  onPress?: (() => void) | undefined
  /** Opens the show where that is more than a page in this tab: the player has to go first. */
  onShow?: ((showId: string) => void) | undefined
  children: ReactNode
}) {
  const known = episode ?? episodeFromQueueItem(item)
  const menu = useEpisodeMenu(known, show ?? showFromQueueItem(item), {
    upNext: true,
    stored: episode !== null,
    here: { episode: onOpen === undefined },
    onChoose: onOpen,
  })
  function select(id: string) {
    if (id === "play") void playQueued(item)
    else if (id === "next" || id === "last") moveToEnd(item, id)
    else if (id === "show" && onShow) onShow(known.showId)
    else menu.select(id)
  }
  return (
    <HeldRow title={item.title} menu={{ ...menu, select }} onPress={onPress}>
      {children}
    </HeldRow>
  )
}

/**
 * Around the content of a row of a playlist that Mo filled: a swipe to the right plays the episode
 * next, one to the left takes it out of the playlist, and holding the row opens the one episode
 * menu, which starts with the same two. `onRemove` may give back what puts the episode in again,
 * then the line at the bottom has Undo.
 */
export function PlaylistRowSwipe({
  episode,
  show,
  inLibrary,
  onOpen,
  onRemove,
  children,
}: {
  episode: StoredEpisode
  show: Show | null
  /** False for an episode of a show that is not followed. */
  inLibrary: boolean
  /** Left out for an episode that has no page to open. */
  onOpen?: (() => void) | undefined
  onRemove: () => void | (() => void)
  children: ReactNode
}) {
  const menu = useEpisodeMenu(episode, show, {
    stored: inLibrary,
    onChoose: onOpen,
    onRemove,
  })
  return (
    <HeldRow title={episode.title} menu={menu} onPress={onOpen}>
      {children}
    </HeldRow>
  )
}

/** A row with its two swipes, its held menu and what a tap does, also a tap on the lifted row. */
function HeldRow({
  title,
  menu,
  onPress,
  children,
}: {
  title: string
  menu: EpisodeMenuState
  onPress: (() => void) | undefined
  children: ReactNode
}) {
  const row = (
    <Pressable
      className="flex-row"
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={!onPress && HOLDS}
      {...(onPress ? { onPress: timedPress(onPress) } : {})}
      {...(HOLDS
        ? {}
        : { onLongPress: () => openHeldMenu(title, menu.layout, menu.select) })}
    >
      {children}
    </Pressable>
  )
  if (Podcasts === null) return row
  return (
    <EpisodeRowSwipe
      actions={rowActions(menu.layout)}
      enabled
      onAction={(action) => menu.select(action.id)}
      hold={{
        entries: layoutEntries(menu.layout),
        onSelect: (id) => (id === "open" ? onPress?.() : menu.select(id)),
      }}
    >
      {row}
    </EpisodeRowSwipe>
  )
}
