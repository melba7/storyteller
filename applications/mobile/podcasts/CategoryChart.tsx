// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { ActivityIndicator, FlatList, Pressable, View } from "react-native"

import { Text } from "@/components/ui/text"
import {
  CHART_CATEGORIES,
  type ChartShow,
  TOP_CHART,
} from "@/modules/podcasts/charts"

import { Artwork } from "./Artwork"
import { useOpenPreview } from "./ChartRow"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { useChart } from "./discoverHooks"

/** A category's top podcasts, or the overall chart ("Top Shows"), as a list pushed from New. */
export function CategoryChart({ id }: { id: string }) {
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
          <Text className="text-muted-foreground px-8 py-12 text-center">
            This category isn&apos;t in the list.
          </Text>
        </BelowBar>
      ) : chart.loading ? (
        <BelowBar>
          <ActivityIndicator className="mt-8" accessibilityLabel="Loading" />
        </BelowBar>
      ) : chart.error ? (
        <BelowBar>
          <Text className="text-destructive px-8 py-12 text-center">
            {chart.error}
          </Text>
        </BelowBar>
      ) : (
        <FlatList<ChartShow>
          className="bg-background flex-1"
          data={chart.data ?? []}
          keyExtractor={(show) => show.appleId}
          contentContainerClassName="px-safe-or-4 plus:px-safe-or-5 gap-3"
          contentInsetAdjustmentBehavior="automatic"
          ListEmptyComponent={
            <Text className="text-muted-foreground py-6 text-center text-sm">
              Nothing is on this chart right now.
            </Text>
          }
          renderItem={({ item, index }) => (
            <Pressable
              className="active:bg-secondary flex-row items-center gap-3 rounded-md py-1"
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, number ${index + 1}`}
              onPress={() => open(item.feedUrl)}
            >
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
            </Pressable>
          )}
        />
      )}
      <ScreenBar title={category?.name ?? "Category"} />
    </>
  )
}
