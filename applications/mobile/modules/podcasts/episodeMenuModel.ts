// LOFI-FORK: the podcasts section's episode menu rules (see FORK.md).
//
// What the menu of an episode offers and in which order. It is the same menu for the "…" of a row,
// a long press on it, the bars and the big cards. It starts with what the row's two swipes do. The
// screen binds each id to what it does.
import { type DownloadAction } from "./downloads"

export type MenuItemId =
  | "save"
  | "share"
  | "next"
  | "last"
  | "remove-queued"
  | "remove-listed"
  | "played"
  | "play"
  | "episode"
  | "show"
  | "transcript"
  | "playlist"
  | "archive"
  | "download"

export type MenuItem = {
  id: string
  title: string
  /** An SF Symbol name. */
  icon: string
  destructive?: boolean
}

export type MenuLayout = {
  /** What the row's swipes do: first the one to the right, then the one to the left. */
  top: MenuItem[]
  /** The groups below, each set apart by a line. Never empty. */
  groups: MenuItem[][]
}

export type MenuFacts = {
  starred: boolean
  played: boolean
  archived: boolean
  queued: boolean
  /** A preview episode isn't in the library: no Save, played mark, archive, or pages. */
  preview: boolean
  /** The player has this episode loaded, so it has a transcript to open. Default false. */
  transcript?: boolean
  /** The player has this episode, and Swift never queues that one: no Play Next, no Play Last. */
  inPlayer?: boolean
  /** The page the menu is on: its own "Go to" entry is left out. */
  here?: { episode?: boolean; show?: boolean }
  /** A row of Up Next. Its swipes are Download and Remove, and a tap does not play it. */
  upNext?: boolean
  /** A row of a playlist that Mo filled. Its swipe to the left takes it out of the playlist. */
  playlist?: boolean
  /** A row of Downloaded. Its swipe to the left removes the download or ends one that still runs. */
  downloads?: boolean
  /** The download entry's title and whether it is destructive; null when there is none. */
  download: { title: string; destructive: boolean; icon: string } | null
  /** Extra entries for an added file, in their own group after Archive. */
  extra?: MenuItem[]
}

/**
 * Whether taking back "Archive" has to download the episode again: archiving deletes its download, or
 * ends one that still runs. `download` is what its download entry does, null when it has none.
 */
export function undoDownloads(
  archived: boolean,
  download: DownloadAction | null,
): boolean {
  return !archived && (download === "delete" || download === "cancel")
}

const PLAY_NEXT: MenuItem = {
  id: "next",
  title: "Play Next",
  icon: "text.line.first.and.arrowtriangle.forward",
}

const REMOVE_QUEUED: MenuItem = {
  id: "remove-queued",
  title: "Remove from Up Next",
  icon: "minus.circle",
  destructive: true,
}

const REMOVE_LISTED: MenuItem = {
  id: "remove-listed",
  title: "Remove from Playlist",
  icon: "minus.circle",
  destructive: true,
}

const ADD_TO_PLAYLIST: MenuItem = {
  id: "playlist",
  title: "Add to Playlist",
  icon: "text.badge.plus",
}

function saveItem(starred: boolean): MenuItem {
  return {
    id: "save",
    title: starred ? "Unsave" : "Save",
    icon: starred ? "bookmark.slash" : "bookmark",
  }
}

function playedItem(played: boolean): MenuItem {
  return {
    id: "played",
    title: played ? "Mark as Unplayed" : "Mark as Played",
    icon: played ? "rectangle.badge.minus" : "rectangle.badge.checkmark",
  }
}

/** What a menu starts with, which is also what the row's swipes do (`rowActions`). */
function topItems({
  starred,
  played,
  preview,
  inPlayer,
  upNext,
  playlist,
  downloads,
  download,
}: MenuFacts): MenuItem[] {
  if (upNext) {
    return [
      ...(download ? [{ id: "download", ...download }] : []),
      REMOVE_QUEUED,
    ]
  }
  // The player's own episode is never queued, and one the library does not have cannot be saved.
  const first = !inPlayer
    ? PLAY_NEXT
    : preview
      ? ADD_TO_PLAYLIST
      : saveItem(starred)
  if (playlist) return [first, REMOVE_LISTED]
  if (downloads && download) return [first, { id: "download", ...download }]
  return preview ? [first] : [first, playedItem(played)]
}

/** The menu for an episode. */
export function menuLayout(facts: MenuFacts): MenuLayout {
  const { preview, upNext = false, playlist = false } = facts
  const top = topItems(facts)
  const isOnTop = (id: string) => top.some((item) => item.id === id)
  const queueing: MenuItem[] = [
    // These two lists' rows have no play button.
    ...(upNext || playlist
      ? [{ id: "play", title: "Play Now", icon: "play" }]
      : []),
    ...(upNext ? [PLAY_NEXT] : []),
    ...(facts.inPlayer
      ? []
      : [
          {
            id: "last",
            title: "Play Last",
            icon: "text.line.last.and.arrowtriangle.forward",
          },
        ]),
    ...(facts.queued && !upNext ? [REMOVE_QUEUED] : []),
    ...(preview || isOnTop("played") ? [] : [playedItem(facts.played)]),
  ]
  const keeping: MenuItem[] = [
    ...(preview || isOnTop("save") ? [] : [saveItem(facts.starred)]),
    ...(isOnTop("playlist") ? [] : [ADD_TO_PLAYLIST]),
    { id: "share", title: "Share", icon: "square.and.arrow.up" },
  ]
  const pages: MenuItem[] = preview
    ? []
    : [
        ...(facts.here?.episode
          ? []
          : [{ id: "episode", title: "Go to Episode", icon: "info.square" }]),
        ...(facts.here?.show
          ? []
          : [
              {
                id: "show",
                title: "Go to Show",
                icon: "dot.radiowaves.up.forward",
              },
            ]),
        ...(facts.transcript
          ? [
              {
                id: "transcript",
                title: "View Transcript",
                icon: "quote.bubble",
              },
            ]
          : []),
      ]
  const putAway: MenuItem[] = [
    ...(preview
      ? []
      : [
          {
            id: "archive",
            title: facts.archived ? "Unarchive" : "Archive",
            icon: facts.archived ? "tray.and.arrow.up" : "archivebox",
          },
        ]),
    ...(facts.extra ?? []),
  ]
  const download: MenuItem[] =
    facts.download && !isOnTop("download")
      ? [{ id: "download", ...facts.download }]
      : []
  return {
    top,
    groups: [queueing, keeping, pages, putAway, download].filter(
      (group) => group.length > 0,
    ),
  }
}

/** What the menu of a show's tile offers. */
export type ShowMenuFacts = {
  followed: boolean
  /** The page the tile is on is the show's own. */
  here?: boolean
  /** Its newest episode is known, so it can be played. */
  latest: boolean
  /** It has a page for its settings: only a show of the library has. */
  settings: boolean
}

/** The menu for a show, wherever its tile stands: Apple's, with the newest episode in it. */
export function showMenuLayout(facts: ShowMenuFacts): MenuLayout {
  return {
    top: [
      facts.followed
        ? {
            id: "unfollow",
            title: "Unfollow",
            icon: "minus.circle",
            destructive: true,
          }
        : { id: "follow", title: "Follow", icon: "plus.circle" },
      { id: "share", title: "Share", icon: "square.and.arrow.up" },
    ],
    groups: [
      facts.latest
        ? [{ id: "latest", title: "Play Latest Episode", icon: "play" }]
        : [],
      [
        ...(facts.here
          ? []
          : [
              {
                id: "show",
                title: "Go to Show",
                icon: "dot.radiowaves.up.forward",
              },
            ]),
        ...(facts.settings
          ? [{ id: "settings", title: "Settings", icon: "gear" }]
          : []),
      ],
    ].filter((group) => group.length > 0),
  }
}

/** What the bubble says after Play Next or Play Last. One that waited there already only moved. */
export function queuedLine(place: "next" | "last", queued: boolean) {
  if (place === "next") return "Playing Next"
  return queued ? "Playing Last" : "Added to Up Next"
}

/** The SF Symbol for what a download entry does. */
export function downloadIcon(
  action: "download" | "retry" | "cancel" | "delete",
) {
  switch (action) {
    case "download":
    case "retry":
      return "arrow.down.circle"
    case "cancel":
      return "xmark.circle"
    case "delete":
      return "trash"
  }
}
