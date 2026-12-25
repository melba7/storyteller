// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Flag } from "lucide-react-native"
import { useMemo } from "react"
import { FlatList, View } from "react-native"

import { type Bookmark } from "@/modules/podcasts/bookmarks"
import { bookmarkFacts } from "@/modules/podcasts/playlistLook"

import { BookmarkRow, playBookmark } from "./BookmarkRow"
import { EmptyState } from "./EmptyState"
import { ListHead } from "./ListHead"
import { type Beside, ListPage, useOwnEpisode } from "./ListPage"
import { TRY_AGAIN, useFreeHeight } from "./ListState"
import { RowsSkeleton } from "./RowsSkeleton"
import { useEpisodesByIds } from "./hooks"
import { useAllBookmarks } from "./useBookmarks"
import { usePageFrame } from "./usePageFrame"
import { useShowMap } from "./useShowMap"
import { useStandingList } from "./useStandingList"

const bookmarkKey = (bookmark: Bookmark) => bookmark.id

/** Library's Bookmarks: every bookmark, the newest first. Tap one to play from there. */
export function Bookmarks({ beside }: { beside?: Beside }) {
  const bookmarks = useAllBookmarks()
  const own = useOwnEpisode(bookmarks.data?.[0]?.episodeId)
  if (beside) return <BookmarkList beside={beside} />
  return (
    <ListPage
      source="bookmarks"
      title="Bookmarks"
      episode={own?.chosen ?? (bookmarks.loading ? undefined : null)}
    >
      <BookmarkList beside={own} />
    </ListPage>
  )
}

function BookmarkList({ beside }: { beside: Beside | undefined }) {
  const { left, right } = usePageFrame()
  const room = useFreeHeight()
  const bookmarks = useAllBookmarks()
  const list = bookmarks.data ?? []
  const ids = [...new Set(list.map(({ episodeId }) => episodeId))]
  const episodes = useEpisodesByIds(ids)
  const shows = useShowMap()
  const episodeById = useMemo(
    () => new Map((episodes.data ?? []).map((e) => [e.id, e])),
    [episodes.data],
  )
  const place = useStandingList(
    "bookmarks",
    list.length,
    list.findIndex(({ episodeId }) => episodeId === beside?.chosen),
  )
  return (
    <FlatList<Bookmark>
      className="bg-background flex-1"
      data={list}
      keyExtractor={bookmarkKey}
      contentContainerStyle={{
        minHeight: room,
        paddingLeft: left,
        paddingRight: right,
        paddingBottom: 24,
      }}
      contentInsetAdjustmentBehavior="automatic"
      {...place}
      extraData={beside?.chosen}
      ListHeaderComponent={
        // With what the head and a row keep free it is 16 to the first cover, as on Shows.
        <View className="pb-1">
          <ListHead
            title="Bookmarks"
            facts={bookmarkFacts(list.length, ids.length)}
          />
        </View>
      }
      ListEmptyComponent={
        bookmarks.loading ? (
          <RowsSkeleton place="padded" />
        ) : (
          <EmptyState
            icon={Flag}
            {...(bookmarks.error
              ? {
                  tone: "error" as const,
                  title: "Your Bookmarks Couldn’t Be Read",
                  body: bookmarks.error,
                  action: TRY_AGAIN,
                }
              : {
                  title: "No Bookmarks Yet",
                  body: "In the player, tap the three dots and choose Add Bookmark to mark a place.",
                })}
          />
        )
      }
      renderItem={({ item }) => {
        const episode = episodeById.get(item.episodeId)
        if (!episode) return null
        const show = shows.get(episode.showId) ?? null
        return (
          <BookmarkRow
            bookmark={item}
            context={episode.title}
            imageUrl={episode.imageUrl ?? show?.imageUrl ?? null}
            chosen={episode.id === beside?.chosen}
            onPlay={() => {
              playBookmark(item, episode, show)
              // Beside an episode the bookmark's own one comes to stand at the left.
              beside?.onChoose(episode.id)
            }}
          />
        )
      }}
    />
  )
}
