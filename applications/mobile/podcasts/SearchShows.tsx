// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { FlatList, View } from "react-native"

import {
  type DirectoryShow,
  searchDirectory,
} from "@/modules/podcasts/directory"
import { pagesOfRows } from "@/modules/podcasts/homeLook"

import { ShelfRoom } from "./ShelfRoom"
import { type FoundShow, ShowResult, useFollowed } from "./ShowResult"
import { useDebouncedSearch } from "./useDebouncedSearch"
import { usePageFrame, useShelfFrame, useShelfTile } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"

type Found = FoundShow<DirectoryShow>

/** Searches Apple's directory for shows. Nothing runs for no words. */
export function useFoundShows(term: string) {
  const found = useDebouncedSearch<DirectoryShow>(term, searchDirectory, 400)
  return { ...found, shows: useFollowed(found.results) }
}

/** The shows in one column: the left half of the open phone. */
export function FoundShowList({ shows }: { shows: readonly Found[] }) {
  const { width } = usePageFrame()
  return shows.map((show, index) => (
    <ShowResult
      key={show.id}
      show={show}
      width={width}
      last={index === shows.length - 1}
    />
  ))
}

/**
 * The shows on a page of one column: the best three under each other and the others beside them, so
 * that the episodes stay near.
 */
export function FoundShowShelf({ shows }: { shows: readonly Found[] }) {
  const { inside } = useShelfFrame()
  const { width, gap, step } = useShelfTile("row")
  const row = useRestingCard<FlatList<Found[]>>(step)
  const columns = pagesOfRows(shows)
  return (
    <ShelfRoom>
      <FlatList
        {...row}
        horizontal
        data={columns}
        keyExtractor={(column) => column[0]!.id}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        contentContainerStyle={inside}
        ItemSeparatorComponent={() => <View style={{ width: gap }} />}
        getItemLayout={(_, index) => ({
          length: width,
          offset: inside.paddingLeft + index * step,
          index,
        })}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={5}
        renderItem={({ item: column }) => (
          <View>
            {column.map((show, index) => (
              <ShowResult
                key={show.id}
                show={show}
                width={width}
                last={index === column.length - 1}
              />
            ))}
          </View>
        )}
      />
    </ShelfRoom>
  )
}
