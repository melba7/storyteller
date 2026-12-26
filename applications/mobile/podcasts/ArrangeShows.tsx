// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter } from "expo-router"
import { Layers } from "lucide-react-native"
import { useMemo, useState } from "react"
import { View } from "react-native"

import { PageTitle } from "@/apple-look/PageTitle"
import { useFontScale } from "@/apple-look/useFontScale"
import { Text } from "@/components/ui/text"
import { saveOwnOrder } from "@/modules/podcasts/db"
import { ORDER_ROW, ORDER_WORDS } from "@/modules/podcasts/episodeRowSize"
import { sortShows } from "@/modules/podcasts/libraryView"
import { readableError } from "@/modules/podcasts/nativeError"
import { rowHeightFor } from "@/modules/podcasts/playerFrame"

import { Artwork } from "./Artwork"
import { DragList } from "./DragList"
import { EmptyState } from "./EmptyState"
import { Sides } from "./ResultRow"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { useShowActivity, useShows } from "./hooks"
import { useBarWord } from "./useBarWord"
import { useLibraryView } from "./useLibraryView"

const TITLE = "Arrange Shows"

/**
 * The screen for arranging shows by hand. It starts from the order the library shows now.
 * Drag a row by its handle (or use VoiceOver's Move up and Move down), then Done saves it
 * and switches the library to "Your order". Cancel changes nothing.
 */
export function ArrangeShows() {
  const fontScale = useFontScale()
  const router = useRouter()
  const barWord = useBarWord()
  const shows = useShows()
  const activity = useShowActivity()
  const { view, change } = useLibraryView()
  const [order, setOrder] = useState<string[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const byId = useMemo(
    () => new Map((shows.data ?? []).map((show) => [show.id, show])),
    [shows.data],
  )
  // The list is fixed once, from the order on screen; later library changes do not shuffle it.
  const ids =
    order ??
    (shows.data && view
      ? sortShows(shows.data, view.order, activity.data ?? {}).map((s) => s.id)
      : null)

  async function done() {
    if (!ids || saving) return
    setSaving(true)
    setProblem(null)
    try {
      await saveOwnOrder(ids)
      change({ order: "own" })
      router.back()
    } catch (cause) {
      setProblem(readableError(cause))
      setSaving(false)
    }
  }

  return (
    <>
      {shows.error && ids === null ? (
        <BelowBar title={TITLE}>
          <EmptyState
            icon={Layers}
            tone="error"
            title="Your Shows Couldn’t Be Read"
            body={shows.error}
            action={{ label: "Back", onPress: () => router.back() }}
          />
        </BelowBar>
      ) : ids === null ? (
        <BelowBar title={TITLE}>
          <RowsSkeleton />
        </BelowBar>
      ) : (
        <DragList
          wide
          header={
            <>
              <PageTitle>{TITLE}</PageTitle>
              {problem ? (
                <Sides>
                  <Text
                    variant="second"
                    className="text-destructive py-2"
                    accessibilityRole="alert"
                  >
                    {problem}
                  </Text>
                </Sides>
              ) : null}
            </>
          }
          ids={ids}
          rowHeight={rowHeightFor(ORDER_ROW.height, fontScale)}
          separatorInset={ORDER_WORDS}
          onChange={setOrder}
          label={(id, index, count) =>
            `${byId.get(id)?.title ?? ""}, place ${index + 1} of ${count}`
          }
          renderContent={(id) => {
            const show = byId.get(id)
            if (!show) return null
            return (
              <View className="flex-row items-center gap-3">
                <Artwork uri={show.imageUrl} size={ORDER_ROW.picture} />
                <Text
                  variant="queueTitle"
                  className="flex-1"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.5}
                >
                  {show.title}
                </Text>
              </View>
            )
          }}
        />
      )}
      <ScreenBar
        large
        title={TITLE}
        left={
          <Stack.Toolbar.Button
            {...barWord("Cancel", "xmark")}
            accessibilityLabel="Cancel"
            onPress={() => router.back()}
          />
        }
        right={
          <Stack.Toolbar.Button
            {...barWord("Done", "checkmark")}
            variant="done"
            disabled={ids === null || saving}
            accessibilityLabel="Done"
            onPress={done}
          />
        }
      />
    </>
  )
}
