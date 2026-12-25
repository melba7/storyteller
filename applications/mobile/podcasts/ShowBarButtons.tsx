// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack } from "expo-router"
import { Alert, Linking } from "react-native"

import { saveShowSettings } from "@/modules/podcasts/dbSettings"
import { archivedCount } from "@/modules/podcasts/episodeList"
import {
  EPISODE_FILTERS,
  type EpisodeFilter,
} from "@/modules/podcasts/episodeRowLook"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalFeedUrl } from "@/modules/podcasts/localFiles"
import { webUrl } from "@/modules/podcasts/people"
import { markPlayed } from "@/modules/podcasts/playerInstance"
import { showShare } from "@/modules/podcasts/share"
import { type EpisodeSort } from "@/modules/podcasts/showSettings"

import { shareContent } from "./ShareButton"

const SORTS: { id: EpisodeSort; title: string }[] = [
  { id: "newest", title: "Newest First" },
  { id: "oldest", title: "Oldest First" },
  { id: "shortest", title: "Shortest First" },
  { id: "longest", title: "Longest First" },
]

interface Options {
  show: Show
  /** All of the show's episodes, whatever the page lists now. */
  episodes: readonly StoredEpisode[]
  /** Which episodes the page lists now, and the way to change that. */
  filter: EpisodeFilter
  onFilter: (filter: EpisodeFilter) => void
  /** Starts picking several episodes. */
  onSelect: () => void
  /** Opens the show's settings. */
  onSettings: () => void
  /** Asks to unfollow (or, for the "Your files" show, delete it). */
  onUnfollow: () => void
}

/** The menu line that opens the show's own page on the web, for a show that names one. */
export function websiteItem({ link }: Pick<Show, "link">) {
  const url = webUrl(link)
  return url ? (
    <Stack.Toolbar.MenuAction
      key="website"
      icon="safari"
      onPress={() => {
        Linking.openURL(url).catch(() =>
          Alert.alert("Couldn't open the website"),
        )
      }}
    >
      Open Website
    </Stack.Toolbar.MenuAction>
  ) : null
}

/** Asks first: a hundred played marks are not taken back one by one. */
function confirmAllPlayed(episodes: readonly StoredEpisode[]) {
  const ids = episodes.filter(({ played }) => !played).map(({ id }) => id)
  Alert.alert(
    "Mark All as Played?",
    ids.length === 1
      ? "This is 1 episode."
      : `These are ${ids.length} episodes.`,
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Mark All as Played",
        onPress: () => {
          markPlayed(ids, true).catch((cause: unknown) =>
            console.warn("Couldn't mark the show's episodes as played", cause),
          )
        },
      },
    ],
  )
}

/**
 * The show page's native toolbar items, one glass group at the right: a filter menu (Unplayed,
 * All Episodes, Downloaded, Saved, Archived), a sort menu (how the episodes are ordered and grouped,
 * kept per show) and a "…" menu with Select Episodes, Mark All as Played, Share, the website,
 * Settings and Unfollow. It returns the items themselves, not a component, because a toolbar finds
 * its items by their type among its direct children.
 */
export function showBarItems({
  show,
  episodes,
  filter,
  onFilter,
  onSelect,
  onSettings,
  onUnfollow,
}: Options) {
  const { settings } = show
  const archived = archivedCount(episodes)
  const save = (patch: Partial<typeof settings>) => {
    saveShowSettings(show.id, { ...settings, ...patch }).catch(
      (cause: unknown) => console.warn("Couldn't save the show's view", cause),
    )
  }
  return [
    <Stack.Toolbar.Menu
      key="filter"
      icon={
        filter === "all"
          ? "line.3.horizontal.decrease"
          : "line.3.horizontal.decrease.circle.fill"
      }
      accessibilityLabel="Filter episodes"
    >
      {EPISODE_FILTERS.map((entry) => (
        <Stack.Toolbar.MenuAction
          key={entry.id}
          isOn={filter === entry.id}
          onPress={() => onFilter(entry.id)}
        >
          {entry.title}
        </Stack.Toolbar.MenuAction>
      ))}
    </Stack.Toolbar.Menu>,
    <Stack.Toolbar.Menu
      key="sort"
      icon="arrow.up.arrow.down"
      accessibilityLabel="Sort and group episodes"
    >
      <Stack.Toolbar.Menu inline title="Sort by">
        {SORTS.map((sort) => (
          <Stack.Toolbar.MenuAction
            key={sort.id}
            isOn={settings.sort === sort.id}
            onPress={() => save({ sort: sort.id })}
          >
            {sort.title}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
      <Stack.Toolbar.Menu inline title="Group">
        <Stack.Toolbar.MenuAction
          isOn={settings.groupBySeason}
          onPress={() => save({ groupBySeason: !settings.groupBySeason })}
        >
          Group by Season
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.MenuAction
          isOn={settings.showArchived}
          onPress={() => save({ showArchived: !settings.showArchived })}
        >
          {archived > 0 ? `Show Archived (${archived})` : "Show Archived"}
        </Stack.Toolbar.MenuAction>
      </Stack.Toolbar.Menu>
    </Stack.Toolbar.Menu>,
    <Stack.Toolbar.Menu
      key="more"
      icon="ellipsis"
      accessibilityLabel="More for this show"
    >
      <Stack.Toolbar.MenuAction icon="checklist" onPress={onSelect}>
        Select Episodes
      </Stack.Toolbar.MenuAction>
      <Stack.Toolbar.MenuAction
        icon="checkmark.circle"
        disabled={episodes.every(({ played }) => played)}
        onPress={() => confirmAllPlayed(episodes)}
      >
        Mark All as Played
      </Stack.Toolbar.MenuAction>
      <Stack.Toolbar.MenuAction
        icon="square.and.arrow.up"
        onPress={() => void shareContent(() => showShare(show))}
      >
        Share
      </Stack.Toolbar.MenuAction>
      {websiteItem(show)}
      <Stack.Toolbar.MenuAction icon="gearshape" onPress={onSettings}>
        Settings
      </Stack.Toolbar.MenuAction>
      <Stack.Toolbar.MenuAction
        icon="minus.circle"
        destructive
        onPress={onUnfollow}
      >
        {isLocalFeedUrl(show.feedUrl) ? "Delete Show" : "Unfollow"}
      </Stack.Toolbar.MenuAction>
    </Stack.Toolbar.Menu>,
  ]
}
