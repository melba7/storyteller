// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Check, Plus } from "lucide-react-native"
import { useMemo, useState } from "react"
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  View,
} from "react-native"

import { showToast } from "@/apple-look/Toast"
import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { findShowByFeed } from "@/modules/podcasts/applePodcasts"
import { subscribe } from "@/modules/podcasts/dbFeeds"
import {
  type DirectoryShow,
  searchDirectory,
} from "@/modules/podcasts/directory"
import { pagesOfRows } from "@/modules/podcasts/homeLook"
import { Podcasts } from "@/modules/podcasts/index"
import { readableError } from "@/modules/podcasts/nativeError"
import { previewHref, pushOnce, showHref } from "@/modules/podcasts/routes"

import { PressableScale } from "./PressableScale"
import {
  RESULT_DISC,
  RESULT_WORDS,
  ResultEnd,
  ResultLine,
  ResultWords,
  resultWords,
  useResultHeight,
} from "./ResultRow"
import { SFIcon } from "./SFIcon"
import { ShelfRoom } from "./ShelfRoom"
import { done, tap } from "./haptics"
import { useShows } from "./hooks"
import { useDebouncedSearch } from "./useDebouncedSearch"
import { usePageFrame, useShelfFrame, useShelfTile } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"

/** A show that was found, with its id in the library when Mo follows it. */
type FoundShow = DirectoryShow & { ownId: string | null }

/** Searches Apple's directory for shows. Nothing runs for no words. */
export function useFoundShows(term: string) {
  const found = useDebouncedSearch<DirectoryShow>(term, searchDirectory, 400)
  const followed = useShows().data
  const { results } = found
  const shows = useMemo(
    () =>
      results.map((show): FoundShow => ({
        ...show,
        ownId: findShowByFeed(followed ?? [], show.feedUrl)?.id ?? null,
      })),
    [results, followed],
  )
  return { ...found, shows }
}

/** The round plus that follows a show at once, without opening it. */
function FollowButton({ show }: { show: DirectoryShow }) {
  const { accent, pill } = useTone()
  const [adding, setAdding] = useState(false)

  async function follow() {
    tap()
    setAdding(true)
    try {
      await subscribe(show.feedUrl)
      done()
      showToast({
        text: `Following ${show.title}`,
        symbol: { name: "checkmark", fallback: Check },
      })
    } catch (cause) {
      Alert.alert(`Couldn't follow ${show.title}`, readableError(cause))
    } finally {
      setAdding(false)
    }
  }

  return (
    <Pressable
      className="items-center justify-center active:opacity-60"
      style={{ width: BUTTON.touch, height: BUTTON.touch }}
      accessibilityRole="button"
      accessibilityLabel={`Follow ${show.title}`}
      accessibilityState={{ busy: adding, disabled: adding }}
      disabled={adding}
      onPress={() => void follow()}
    >
      <View
        className="items-center justify-center rounded-full"
        style={{
          width: RESULT_DISC,
          height: RESULT_DISC,
          backgroundColor: pill,
        }}
      >
        {adding ? (
          <ActivityIndicator color={accent} />
        ) : (
          <SFIcon name="plus" size={15} color={accent} fallback={Plus} />
        )}
      </View>
    </Pressable>
  )
}

/** One show: a tap opens its page, or its preview when Mo does not follow it yet. */
function ShowResult({
  show,
  width,
  last,
}: {
  show: FoundShow
  width: number
  last: boolean
}) {
  const router = useRouter()
  const segments = useSegments()
  const { quiet } = useTone()
  const height = useResultHeight()
  return (
    <View style={{ width, height }}>
      <PressableScale
        size="row"
        style={{ ...RESULT_WORDS, width: resultWords(width), height }}
        accessibilityRole="button"
        accessibilityLabel={[
          show.title,
          show.author,
          show.ownId ? "Following" : "",
        ]
          .filter((part) => part !== "")
          .join(", ")}
        onPress={() =>
          pushOnce(
            router,
            show.ownId
              ? showHref(segments, show.ownId)
              : previewHref(segments, show.feedUrl, { image: show.imageUrl }),
          )
        }
      >
        <ResultWords
          imageUrl={show.imageUrl}
          title={show.title}
          line={show.author}
        />
      </PressableScale>
      {show.ownId ? (
        <ResultEnd>
          <SFIcon name="checkmark" size={15} color={quiet} fallback={Check} />
        </ResultEnd>
      ) : Podcasts === null ? null : (
        <ResultEnd>
          <FollowButton show={show} />
        </ResultEnd>
      )}
      {last ? null : <ResultLine />}
    </View>
  )
}

/** The shows in one column: the left half of the open phone. */
export function FoundShowList({ shows }: { shows: readonly FoundShow[] }) {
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
export function FoundShowShelf({ shows }: { shows: readonly FoundShow[] }) {
  const { inside } = useShelfFrame()
  const { width, gap, step } = useShelfTile("row")
  const row = useRestingCard<FlatList<FoundShow[]>>(step)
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
