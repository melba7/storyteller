// LOFI-FORK: the podcasts section's screens (see FORK.md).
//
// The search on a show's page: a field above the episodes, and the episodes that match, best
// first, each with the places its transcript says the words. The rules are showSearch.ts.
import { CircleX, Search } from "lucide-react-native"
import { type RefObject, useCallback, useRef, useState } from "react"
import { Alert, type FlatList, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { BUTTON } from "@/apple-look/look"
import { useFontScale } from "@/apple-look/useFontScale"
import { Icon } from "@/components/ui/icon"
import { Input } from "@/components/ui/input"
import { Text } from "@/components/ui/text"
import { ORDER_WORDS } from "@/modules/podcasts/episodeRowSize"
import type { SearchDoc } from "@/modules/podcasts/fuzzySearch"
import type { SpokenEpisodeMatch } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { player } from "@/modules/podcasts/playerInstance"
import { relatedWordsFor } from "@/modules/podcasts/relatedWordsNative"
import { cutUp } from "@/modules/podcasts/searchIndex"
import { fieldWords } from "@/modules/podcasts/showPage"
import { rankShowSearch, showDoc } from "@/modules/podcasts/showSearch"
import { spokenTime } from "@/modules/podcasts/spoken"
import { searchShowTranscripts } from "@/modules/podcasts/transcriptsNative"

import { PressableScale } from "./PressableScale"
import { useDebouncedSearch } from "./useDebouncedSearch"
import { usePageFrame } from "./usePageFrame"

/** One episode found on the show's page, and where its transcript says the words. */
export type ShowFound = {
  episode: StoredEpisode
  spoken: SpokenEpisodeMatch | null
}

/**
 * Searches the show's episodes for the words typed: titles and notes on the phone, and the
 * transcripts of its downloaded episodes. A transcript search that fails leaves only the
 * titles and notes.
 */
export function useShowSearch(
  term: string,
  episodes: readonly StoredEpisode[] | undefined,
) {
  const words = useRef<{
    of: readonly StoredEpisode[]
    docs: Promise<SearchDoc[]>
  } | null>(null)
  const search = useCallback(
    async (typed: string): Promise<ShowFound[]> => {
      const all = episodes ?? []
      // Cut up here and not as the page is drawn: every show's page would open that much later, and
      // stand still again after each change of the library, for a field that is rarely used.
      if (words.current?.of !== all) {
        words.current = { of: all, docs: cutUp(all, showDoc) }
      }
      const [docs, related, spoken] = await Promise.all([
        words.current.docs,
        relatedWordsFor(typed),
        searchShowTranscripts(
          typed,
          all.map(({ id }) => id),
        ).catch(() => []),
      ])
      const byId = new Map(all.map((episode) => [episode.id, episode]))
      return rankShowSearch(typed, docs, spoken, related).flatMap((hit) => {
        const episode = byId.get(hit.id)
        return episode ? [{ episode, spoken: hit.spoken }] : []
      })
    },
    [episodes],
  )
  return useDebouncedSearch(term, search, 250)
}

/**
 * Brings the search field up under the bar when it gets the keyboard, so the keyboard covers
 * neither it nor the results, and again when a fold of the phone puts it elsewhere meanwhile. While
 * typing or searching the list gets a window's height of room below it, or a short list could not
 * scroll that far.
 */
export function useFieldUp<T>(
  list: RefObject<FlatList<T> | null>,
  barHeight: number,
  searching: boolean,
) {
  const top = useRef(0)
  const [typing, setTyping] = useState(false)
  const { height } = useWindowFrame()
  const bringUp = (animated: boolean) =>
    requestAnimationFrame(() =>
      list.current?.scrollToOffset({
        offset: top.current - barHeight,
        animated,
      }),
    )
  return {
    fieldProps: {
      onFocus: () => {
        setTyping(true)
        bringUp(true)
      },
      onBlur: () => setTyping(false),
      onTop: (y: number) => {
        const moved = y !== top.current
        top.current = y
        if (typing && moved) bringUp(false)
      },
    },
    footer: typing || searching ? <View style={{ height }} /> : undefined,
  }
}

/** Larger, iOS shrinks the placeholder to fit and it sinks to the field's lower edge. */
const MAX_SCALE = 1.5

/** What the field's words cannot have of its width: the sides, the magnifier and its gap. */
const BESIDE_WORDS = 54

/** The search field above the show's episodes. */
export function ShowSearchField({
  term,
  onTerm,
  onFocus,
  onBlur,
  onTop,
}: {
  term: string
  onTerm: (term: string) => void
  /** The field got the keyboard: the page brings it up under the bar. */
  onFocus: () => void
  onBlur: () => void
  /** Where the field's row starts in the list. */
  onTop: (y: number) => void
}) {
  const tone = useTone()
  const { left, right, width } = usePageFrame()
  const scale = Math.min(useFontScale(), MAX_SCALE)
  return (
    <View
      className="pb-2"
      style={{ paddingLeft: left, paddingRight: right }}
      onLayout={(event) => onTop(event.nativeEvent.layout.y)}
    >
      <View
        className="flex-row items-center gap-2 rounded-full pl-4"
        style={{ minHeight: BUTTON.height, backgroundColor: tone.card }}
      >
        <Icon as={Search} size={18} color={tone.quiet} />
        <Input
          className="min-h-11 flex-1 rounded-none bg-transparent px-0 dark:bg-transparent"
          style={{ color: tone.ink }}
          placeholder={fieldWords(width - BESIDE_WORDS, scale)}
          placeholderTextColor={tone.quiet}
          maxFontSizeMultiplier={MAX_SCALE}
          value={term}
          onChangeText={onTerm}
          onFocus={onFocus}
          onBlur={onBlur}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="never"
          accessibilityLabel="Search this show"
        />
        {term !== "" ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Clear the search"
            onPress={() => onTerm("")}
          >
            <View className="size-12 items-center justify-center">
              <Icon as={CircleX} size={18} color={tone.quiet} />
            </View>
          </PressableScale>
        ) : (
          <View className="w-3" />
        )}
      </View>
    </View>
  )
}

function playFrom(episode: StoredEpisode, show: Show, seconds: number) {
  player
    .playFrom(episode, show, seconds)
    .catch((cause: unknown) =>
      Alert.alert("The Episode Didn’t Start", readableError(cause)),
    )
}

/** How often the words are said: as typed, or all of them in one line. */
function spokenCount({ phrase, lines }: SpokenEpisodeMatch): string {
  if (!phrase)
    return lines === 1
      ? "All the words in 1 line"
      : `All the words in ${lines} lines`
  return lines === 1 ? "Said once" : `Said ${lines} times`
}

/**
 * Under an episode that was found: "Said 12 times", then the first places it is said, as in Search. A
 * tap plays from there. The line that ends the episode's row stands under them, not over them.
 */
export function SpokenLines({
  episode,
  show,
  spoken,
}: {
  episode: StoredEpisode
  show: Show
  spoken: SpokenEpisodeMatch
}) {
  const tone = useTone()
  return (
    <View
      style={{
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: tone.line,
      }}
    >
      <Text variant="date" style={{ color: tone.quiet }}>
        {spokenCount(spoken)}
      </Text>
      {spoken.hits.map((hit) => (
        <PressableScale
          key={hit.seconds}
          size="row"
          style={{
            flexDirection: "row",
            alignItems: "baseline",
            paddingVertical: 11,
          }}
          accessibilityRole="button"
          accessibilityLabel={`Play ${episode.title} from ${spokenTime(hit.seconds)}`}
          onPress={() => playFrom(episode, show, hit.seconds)}
        >
          <Text
            variant="time"
            style={{
              minWidth: ORDER_WORDS,
              paddingRight: 6,
              color: tone.accent,
              fontVariant: ["tabular-nums"],
            }}
          >
            {spokenTime(hit.seconds)}
          </Text>
          <Text
            variant="second"
            className="flex-1"
            style={{ color: tone.ink }}
            numberOfLines={2}
          >
            {hit.text}
          </Text>
        </PressableScale>
      ))}
    </View>
  )
}
