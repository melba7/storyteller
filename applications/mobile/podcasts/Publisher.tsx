// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useSegments } from "expo-router"
import { useCallback, useMemo } from "react"
import { FlatList, View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { PageTitle } from "@/apple-look/PageTitle"
import { useTone } from "@/apple-look/Tone"
import { SPACE } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { chartShowHref } from "@/modules/podcasts/chartHref"
import { type DirectoryShow } from "@/modules/podcasts/directory"
import { type Show } from "@/modules/podcasts/library"
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { showCount, sortPublisher } from "@/modules/podcasts/publisher"
import { showHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { useFreeHeight } from "./ListState"
import { PressableScale } from "./PressableScale"
import { PublisherRest } from "./PublisherRest"
import { ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { ShowLink } from "./ShowLink"
import { TopShade } from "./TopShade"
import { useShows } from "./hooks"
import { useBarOverPicture } from "./useBarOverPicture"
import { useClearTop } from "./useClearTop"
import { useGridFrame, usePageFrame } from "./usePageFrame"
import { usePublisher } from "./usePublisher"

/** One cover of the grid, a followed show or one of Apple's directory. */
interface Tile {
  key: string
  title: string
  imageUrl: string | null
  /** The followed show's id, or the feed to look into. */
  own: string | null
  feedUrl: string
}

type Row =
  | { kind: "heading"; key: string; title: string; first: boolean }
  | { kind: "tiles"; key: string; tiles: Tile[]; last: boolean }

const rowKey = (row: Row) => row.key

const ofShow = (show: Show): Tile => ({ ...show, key: show.id, own: show.id })
const ofDirectory = (show: DirectoryShow): Tile => ({
  ...show,
  key: show.feedUrl,
  own: null,
})

/**
 * Everything that one publisher makes, opened from a show's page: the name and how many shows there
 * are, then the ones Mo follows, then all others.
 */
export function PublisherPage({ name }: { name: string }) {
  const tone = useTone()
  const segments = useSegments()
  const followed = useShows().data
  const { data, loading, error, retry } = usePublisher(name)
  const grid = useGridFrame("shows")
  const clearTop = useClearTop()
  const { barHeight, away, onScroll } = useBarOverPicture()
  const room = useFreeHeight()
  const { mine, others } = useMemo(
    () => sortPublisher(name, followed ?? [], data?.shows ?? []),
    [name, followed, data],
  )
  const rows = useMemo<Row[]>(() => {
    const part = (key: string, title: string, tiles: Tile[]): Row[] =>
      tiles.length === 0
        ? []
        : [
            { kind: "heading", key, title, first: key === "mine" },
            ...chunkRows(tiles, grid.columns).map((row, index, all): Row => ({
              kind: "tiles",
              key: `${key}:${row[0]?.key ?? ""}`,
              tiles: row,
              last: index === all.length - 1,
            })),
          ]
    return [
      ...part("mine", "My Shows", mine.map(ofShow)),
      ...part(
        "others",
        mine.length > 0 ? "More Shows" : "All Shows",
        others.map(ofDirectory),
      ),
    ]
  }, [mine, others, grid.columns])

  const renderItem = useCallback(
    ({ item }: { item: Row }) =>
      item.kind === "heading" ? (
        <SectionHeader title={item.title} first={item.first} />
      ) : (
        // The next heading brings its own room over it.
        <View style={{ paddingBottom: item.last ? 0 : SPACE.gridRows }}>
          <GridRow grid={grid}>
            {item.tiles.map((tile) => (
              <ShowLink
                key={tile.key}
                show={
                  tile.own === null
                    ? {
                        title: tile.title,
                        href: chartShowHref(segments, [], tile),
                        feedUrl: tile.feedUrl,
                      }
                    : {
                        title: tile.title,
                        href: showHref(segments, tile.own),
                        showId: tile.own,
                      }
                }
              >
                <PressableScale
                  size="tile"
                  style={{ width: grid.cell }}
                  accessibilityRole="button"
                  accessibilityLabel={tile.title}
                >
                  <Artwork uri={tile.imageUrl} size={grid.cell} />
                  <Text
                    variant="coverName"
                    style={{ marginTop: SPACE.underCover }}
                    numberOfLines={2}
                  >
                    {tile.title}
                  </Text>
                </PressableScale>
              </ShowLink>
            ))}
          </GridRow>
        </View>
      ),
    [grid, segments],
  )
  return (
    <>
      <FlatList<Row>
        className="flex-1"
        style={{ backgroundColor: tone.page }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          minHeight: room,
          paddingBottom: SPACE.gridRows,
        }}
        scrollEventThrottle={32}
        onScroll={onScroll}
        data={rows}
        keyExtractor={rowKey}
        renderItem={renderItem}
        // A heading and the rows of covers of the first screen. The others come after it.
        initialNumToRender={4}
        maxToRenderPerBatch={3}
        strictMode
        ListHeaderComponent={
          <Head
            name={name}
            line={showCount(mine.length + others.length, data?.more ?? false)}
          />
        }
        ListFooterComponentStyle={{ flexGrow: 1 }}
        ListFooterComponent={
          <PublisherRest
            waiting={
              loading ? (mine.length > 0 ? "More Shows" : "All Shows") : null
            }
            error={error}
            nothing={rows.length === 0}
            onRetry={retry}
          />
        }
      />
      <TopShade page={null} shown={away} barHeight={barHeight} />
      <Stack.Screen options={clearTop} />
      <ScreenBar title={name} titleHidden />
    </>
  )
}

/** The name, and one quiet line that says how many shows there are, as at the top of a list. */
function Head({ name, line }: { name: string; line: string }) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  return (
    <>
      <PageTitle whole>{name}</PageTitle>
      {line ? (
        <Text
          variant="second"
          style={{
            color: tone.quiet,
            marginLeft: left,
            marginRight: right,
            // The first heading under it brings most of the room between them.
            marginBottom: 8,
          }}
        >
          {line}
        </Text>
      ) : null}
    </>
  )
}
