// LOFI-FORK: the podcasts section's player menu (see FORK.md).
import { type MenuAction } from "@/components/ui/menu"

/**
 * What the player's "..." menu needs, as plain values and callbacks. The menu is short on purpose:
 * iOS 26 would not scroll a long one inside the player's sheet, so the top level has at most 10
 * rows and "Clear Up Next", and the rarer actions sit in submenus.
 */
export type PlayerMenuInput = {
  /** What ad finding came to ("3 ads found", "Your Mac's marks"), the menu's first words. */
  adLine?: string
  preview: boolean
  saved: boolean
  played: boolean
  hasChapters: boolean
  hasShow: boolean
  /** Something waits in Up Next. */
  hasQueue: boolean
  on: {
    save: () => void
    share: () => void
    shareFrom: () => void
    playlist: () => void
    episode: () => void
    show: () => void
    allChapters: () => void
    previousChapter: () => void
    nextChapter: () => void
    notes: () => void
    addBookmark: () => void
    allBookmarks: () => void
    played: () => void
    settings: () => void
    clearQueue: () => void
  }
}

/**
 * Four sections with a line between them, and one more to empty Up Next. Only the first can have a
 * title: how ad finding stands. Empty ones are left out. The words and symbols are those of an
 * episode's menu everywhere else (episodeMenuModel.ts) and of the Library ("flag" for bookmarks,
 * because Saved has the bookmark).
 */
export function playerMenuActions(input: PlayerMenuInput): MenuAction[] {
  const { preview, saved, played, on } = input

  const first: MenuAction[] = []
  if (!preview) {
    first.push({
      id: "save",
      title: saved ? "Unsave" : "Save",
      image: saved ? "bookmark.slash" : "bookmark",
      onPress: on.save,
    })
  }
  first.push(
    {
      id: "share-menu",
      title: "Share",
      image: "square.and.arrow.up",
      subactions: [
        {
          id: "share",
          title: "Share Episode",
          image: "square.and.arrow.up",
          onPress: on.share,
        },
        {
          id: "share-from",
          title: "Share from Here",
          image: "clock.arrow.circlepath",
          onPress: on.shareFrom,
        },
      ],
    },
    {
      id: "playlist",
      title: "Add to Playlist",
      image: "text.badge.plus",
      onPress: on.playlist,
    },
  )

  const places: MenuAction[] = []
  if (!preview) {
    places.push({
      id: "episode",
      title: "Go to Episode",
      image: "info.square",
      onPress: on.episode,
    })
  }
  if (input.hasShow) {
    places.push({
      id: "show",
      title: "Go to Show",
      image: "dot.radiowaves.up.forward",
      onPress: on.show,
    })
  }

  const inside: MenuAction[] = []
  if (input.hasChapters) {
    inside.push({
      id: "chapters-menu",
      title: "Chapters",
      image: "list.number",
      subactions: [
        {
          id: "chapters",
          title: "All Chapters",
          image: "list.number",
          onPress: on.allChapters,
        },
        {
          id: "previous",
          title: "Previous Chapter",
          image: "backward.end",
          onPress: on.previousChapter,
        },
        {
          id: "next",
          title: "Next Chapter",
          image: "forward.end",
          onPress: on.nextChapter,
        },
      ],
    })
  }
  inside.push({
    id: "notes",
    title: "Notes",
    image: "text.alignleft",
    onPress: on.notes,
  })
  if (!preview) {
    inside.push({
      id: "bookmarks-menu",
      title: "Bookmarks",
      image: "flag",
      subactions: [
        {
          id: "bookmark",
          title: "Add Bookmark",
          image: "flag",
          onPress: on.addBookmark,
        },
        {
          id: "bookmarks",
          title: "All Bookmarks",
          image: "list.bullet",
          onPress: on.allBookmarks,
        },
      ],
    })
  }

  const last: MenuAction[] = []
  if (!preview) {
    last.push({
      id: "played",
      title: played ? "Mark as Unplayed" : "Mark as Played",
      image: played ? "rectangle.badge.minus" : "rectangle.badge.checkmark",
      onPress: on.played,
    })
    if (input.hasShow) {
      last.push({
        id: "settings",
        title: "Show Settings",
        image: "gear",
        onPress: on.settings,
      })
    }
  }

  const queue: MenuAction[] = input.hasQueue
    ? [
        {
          id: "clear-queue",
          title: "Clear Up Next",
          image: "trash",
          attributes: { destructive: true },
          onPress: on.clearQueue,
        },
      ]
    : []

  return [first, places, inside, last, queue]
    .map((subactions, index) => ({
      id: `section-${index + 1}`,
      title: index === 0 ? (input.adLine ?? "") : "",
      displayInline: true,
      subactions,
    }))
    .filter((section) => section.subactions.length > 0)
}
