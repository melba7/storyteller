// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CloudOff, ListX, SearchX } from "lucide-react-native"
import { FlatList, View } from "react-native"

import { Text } from "@/components/ui/text"
import {
  CHART_CATEGORIES,
  type ChartShow,
  TOP_CHART,
} from "@/modules/podcasts/charts"
import { EPISODES_CHART } from "@/modules/podcasts/topEpisodes"

import { Artwork } from "./Artwork"
import { useOpenPreview } from "./ChartRow"
import { EmptyState } from "./EmptyState"
import { PressableScale } from "./PressableScale"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { TrendingEpisodes } from "./TrendingEpisodes"
import { useChart } from "./discoverHooks"

/**
 * A category's top podcasts, or the overall chart ("Top Shows"), as a list pushed from New.
 * "Trending Episodes" has its own page of episode rows.
 */
export function CategoryChart({ id }: { id: string }) {
  return id === EPISODES_CHART ? <TrendingEpisodes /> : <ShowChart id={id} />
}

function ShowChart({ id }: { id: string }) {
  const category =
    id === TOP_CHART
      ? { id, name: "Top Shows" }
      : CHART_CATEGORIES.find((c) => c.id === id)
  const chart = useChart(id)
  const open = useOpenPreview()
  return (
    <>
      {!category ? (
        <BelowBar>
          <EmptyState
            icon={SearchX}
            title="No such category"
            body="This category isn't in the list."
          />
        </BelowBar>
      ) : chart.loading ? (
        <BelowBar>
          <RowsSkeleton />
        </BelowBar>
      ) : chart.error ? (
        <BelowBar>
          <EmptyState
            icon={CloudOff}
            tone="error"
            title="No chart right now"
            body={chart.error}
            action={{ label: "Try Again", onPress: chart.retry }}
          />
        </BelowBar>
      ) : (
        <FlatList<ChartShow>
          className="bg-background flex-1"
          data={chart.data ?? []}
          keyExtractor={(show) => show.appleId}
          contentContainerClassName="px-safe-or-4 plus:px-safe-or-5 gap-3"
          contentInsetAdjustmentBehavior="automatic"
          ListEmptyComponent={
            <EmptyState
              icon={ListX}
              title="Nothing here yet"
              body="Nothing is on this chart right now."
            />
          }
          renderItem={({ item, index }) => (
            <PressableScale
              size="row"
              className="active:bg-secondary rounded-xl"
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, number ${index + 1}`}
              onPress={() => open(item.feedUrl)}
            >
              <View className="flex-row items-center gap-3 py-1">
                <Text
                  className="text-muted-foreground min-w-10 text-right text-2xl font-bold"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {index + 1}
                </Text>
                <Artwork uri={item.imageUrl} size={60} />
                <View className="flex-1">
                  <Text className="text-base font-bold" numberOfLines={2}>
                    {item.title}
                  </Text>
                  {item.author ? (
                    <Text
                      className="text-muted-foreground text-sm"
                      numberOfLines={1}
                    >
                      {item.author}
                    </Text>
                  ) : null}
                </View>
              </View>
            </PressableScale>
          )}
        />
      )}
      <ScreenBar title={category?.name ?? "Category"} />
    </>
  )
}
