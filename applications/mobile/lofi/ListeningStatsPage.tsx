// LOFI-FORK: the listening stats of the Books section (see FORK.md).
import { Stack, useRouter } from "expo-router"
import { Alert, ScrollView, View } from "react-native"

import {
  GroupedRow,
  GroupedSection,
  groupedScreenClass,
} from "@/apple-look/GroupedList"
import { AudiobookCover } from "@/components/AudiobookCover"
import { EbookCover } from "@/components/EbookCover"
import { MiniPlayerWidget } from "@/components/MiniPlayerWidget"
import { ScreenBackButton } from "@/components/ScreenBackButton"
import { Text } from "@/components/ui/text"
import { type BookWithRelations } from "@/database/books"
import { usesSystemHeader } from "@/lib/nativeChrome"
import { Podcasts } from "@/modules/podcasts/index"
import { pushOnce } from "@/modules/podcasts/routes"
import { formatDuration } from "@/modules/podcasts/stats"
import { DayBars } from "@/podcasts/DayBars"
import { useListBooksQuery } from "@/store/localApi"

import { booksByTime } from "./bookStats"
import { useBookStats } from "./useBookStats"

const NO_BOOKS: BookWithRelations[] = []

/** The Listening stats page: time listened, the last 30 days and the time per book. */
export function ListeningStatsPage() {
  const router = useRouter()
  const { stats, load } = useBookStats()
  const { data: library = NO_BOOKS } = useListBooksQuery()
  const { rows, gone } = booksByTime(stats.books, library)

  function confirmReset() {
    Alert.alert(
      "Reset listening stats?",
      "This clears the time you listened to books. It can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: () => {
            Podcasts?.resetBookStats().then(load, () =>
              Alert.alert("Couldn't reset the stats", "Try again in a moment."),
            )
          },
        },
      ],
    )
  }

  return (
    <>
      <ScrollView
        className={`flex-1 ${groupedScreenClass}`}
        contentContainerClassName="px-safe-or-4 plus:px-safe-or-5 pb-40"
        contentInsetAdjustmentBehavior={
          usesSystemHeader ? "automatic" : "never"
        }
      >
        <GroupedSection
          footer={
            stats.listened > 0
              ? undefined
              : "Nothing yet. Audiobooks and readalouds count from the first minute you listen."
          }
        >
          <View className="gap-1 p-4">
            <Text className="text-muted-foreground text-[15px] leading-5">
              Time listened
            </Text>
            <Text className="text-[34px] leading-[41px] font-bold tabular-nums">
              {formatDuration(stats.listened)}
            </Text>
          </View>
          <GroupedRow
            title="Saved by a faster speed"
            value={formatDuration(stats.savedBySpeed)}
          />
        </GroupedSection>
        <GroupedSection title="Last 30 days">
          <View className="p-4 pt-1">
            <DayBars days={stats.days} />
          </View>
        </GroupedSection>
        {rows.length > 0 || gone > 0 ? (
          <GroupedSection title="By book">
            {rows.map(({ book, seconds }) => (
              <GroupedRow
                key={book.uuid}
                leading={<RowCover book={book} />}
                title={book.title}
                subtitle={book.authors[0]?.name}
                value={formatDuration(seconds)}
                onPress={() => pushOnce(router, `/book/${book.uuid}`)}
              />
            ))}
            {gone > 0 ? (
              <GroupedRow
                key="gone"
                title="Books no longer here"
                value={formatDuration(gone)}
              />
            ) : null}
          </GroupedSection>
        ) : null}
        {stats.listened > 0 ? (
          <GroupedSection>
            <GroupedRow
              title="Reset listening stats"
              destructive
              hideChevron
              onPress={confirmReset}
            />
          </GroupedSection>
        ) : null}
      </ScrollView>
      <Stack.Screen
        options={{
          headerShown: true,
          headerShadowVisible: false,
          title: "Listening stats",
          ...(usesSystemHeader
            ? { headerLargeTitle: true, headerTransparent: true }
            : {}),
        }}
      />
      {/* Contributes header options, it does not render a view. */}
      <ScreenBackButton fallback="/settings" />
      <MiniPlayerWidget />
    </>
  )
}

/** A small cover: the page's for a book with text, else the square one of the audio. */
function RowCover({ book }: { book: BookWithRelations }) {
  const hasText = !!(book.ebook || book.readaloud)
  return (
    <View
      className="bg-secondary overflow-hidden rounded-md"
      style={{ width: 36, height: hasText ? 54 : 36 }}
    >
      {hasText ? <EbookCover book={book} /> : <AudiobookCover book={book} />}
    </View>
  )
}
