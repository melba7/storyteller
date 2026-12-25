// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useSegments } from "expo-router"
import { CloudOff, Podcast } from "lucide-react-native"
import { useCallback, useMemo } from "react"
import { FlatList, View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { useStandingFold } from "@/apple-look/Halves"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useTone } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { SPACE, coverRadius } from "@/apple-look/look"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { Text } from "@/components/ui/text"
import { chartShowHref } from "@/modules/podcasts/chartHref"
import { type DirectoryShow } from "@/modules/podcasts/directory"
import { type Show } from "@/modules/podcasts/library"
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { channelLine, sortPublisher } from "@/modules/podcasts/publisher"
import { showHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { EmptyState } from "./EmptyState"
import { PressableScale } from "./PressableScale"
import { ScreenBar } from "./ScreenBar"
import { SectionHeader } from "./SectionHeader"
import { TopShade } from "./TopShade"
import { ZoomLink } from "./ZoomLink"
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
 * are on a quiet ground, then the ones Mo follows, then all others.
 */
export function PublisherPage({ name }: { name: string }) {
  const tone = useTone()
  const segments = useSegments()
  const followed = useShows().data
  const { data, loading, error, retry } = usePublisher(name)
  const grid = useGridFrame("shows")
  const clearTop = useClearTop()
  const { barHeight, away, headGone, onHeadBottom, onScroll } =
    useBarOverPicture()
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
              <ZoomLink
                key={tile.key}
                href={
                  tile.own === null
                    ? chartShowHref(segments, [], tile)
                    : showHref(segments, tile.own)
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
              </ZoomLink>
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
        contentContainerStyle={{ flexGrow: 1, paddingBottom: SPACE.gridRows }}
        scrollEventThrottle={32}
        onScroll={onScroll}
        data={rows}
        keyExtractor={rowKey}
        renderItem={renderItem}
        strictMode
        ListHeaderComponent={
          <Head
            name={name}
            line={channelLine(mine.length + others.length, data?.more ?? false)}
            barHeight={barHeight}
            onBottom={onHeadBottom}
          />
        }
        ListFooterComponent={
          <Rest
            waiting={
              loading ? (mine.length > 0 ? "More Shows" : "All Shows") : null
            }
            error={error}
            nothing={rows.length === 0}
            onRetry={retry}
          />
        }
      />
      <TopShade
        page={headGone ? null : tone.card}
        shown={away}
        barHeight={barHeight}
      />
      <Stack.Screen options={clearTop} />
      <ScreenBar title={name} titleHidden />
    </>
  )
}

/** Over the name on the glass, and under the line. */
const HEAD = { over: 76, under: 40 } as const

/** The name on a quiet ground of its own, with a hard edge under it. */
function Head({
  name,
  line,
  barHeight,
  onBottom,
}: {
  name: string
  line: string
  barHeight: number
  /** Called with how far under the bar the head ends. */
  onBottom: (bottom: number) => void
}) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  const { width } = useWindowFrame()
  const fold = useStandingFold()
  // While the phone is half folded the words stand in its left half, and none lies on the fold.
  const bent = useHalfFolded() && fold !== null
  return (
    <View
      style={{ backgroundColor: tone.card, marginTop: -barHeight }}
      onLayout={({ nativeEvent: { layout } }) =>
        onBottom(layout.height - barHeight)
      }
    >
      {/* Pulling the list down past its top shows the head's ground. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: -1200,
          left: 0,
          right: 0,
          height: 1200,
          backgroundColor: tone.card,
        }}
      />
      <View
        className="items-center gap-1"
        style={{
          paddingTop: Math.max(HEAD.over, barHeight),
          paddingBottom: HEAD.under,
          paddingLeft: left,
          paddingRight: bent ? width - fold + left : right,
        }}
      >
        <Text
          variant="pageTitle"
          className="text-center"
          style={{ color: tone.ink }}
          accessibilityRole="header"
        >
          {name}
        </Text>
        <Text
          variant="second"
          className="text-center"
          style={{ color: tone.quiet, fontVariant: ["tabular-nums"] }}
        >
          {line}
        </Text>
      </View>
    </View>
  )
}

/** Two rows of covers that are still on their way. */
function Shapes({ heading }: { heading: string }) {
  const grid = useGridFrame("shows")
  return (
    <View accessible accessibilityLabel="Loading">
      <SectionHeader title={heading} />
      <SkeletonGroup>
        {[0, 1].map((row) => (
          <View key={row} style={{ paddingBottom: SPACE.gridRows }}>
            <GridRow grid={grid}>
              {Array.from({ length: grid.columns }, (_, column) => (
                <View key={column} className="gap-2.5">
                  <Skeleton
                    width={grid.cell}
                    height={grid.cell}
                    radius={coverRadius(grid.cell)}
                  />
                  <Skeleton width="70%" height={12} />
                </View>
              ))}
            </GridRow>
          </View>
        ))}
      </SkeletonGroup>
    </View>
  )
}

/** What stands under the shows that are there: shapes for the others, or why there are none. */
function Rest({
  waiting,
  error,
  nothing,
  onRetry,
}: {
  /** The heading of the shows that are still on their way. */
  waiting: string | null
  error: string | null
  nothing: boolean
  onRetry: () => void
}) {
  const { left, right } = usePageFrame()
  if (waiting !== null) return <Shapes heading={waiting} />
  if (error === null && !nothing) return null
  return (
    <View style={{ paddingLeft: left, paddingRight: right, paddingTop: 20 }}>
      {error === null ? (
        <EmptyState
          icon={Podcast}
          title="No Shows Found"
          body="Apple's directory has no shows by this publisher."
        />
      ) : (
        <EmptyState
          icon={CloudOff}
          tone="error"
          title="Couldn't Load the Shows"
          body={error}
          action={{ label: "Try Again", onPress: onRetry }}
        />
      )}
    </View>
  )
}
