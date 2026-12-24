// LOFI-FORK: the podcasts section's screens (see FORK.md).
//
// The search on a show's page: a field above the episodes, and the episodes that match, best
// first, each with the places its transcript says the words. The rules are showSearch.ts.
import { Search, X } from "lucide-react-native"
import { useCallback, useMemo, useRef, useState } from "react"
import { Alert, type FlatList, View } from "react-native"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { Icon } from "@/components/ui/icon"
import { Input } from "@/components/ui/input"
import { Text } from "@/components/ui/text"
import type { SpokenEpisodeMatch } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { player } from "@/modules/podcasts/playerInstance"
import { relatedWordsFor } from "@/modules/podcasts/relatedWordsNative"
import { rankShowSearch, showDoc } from "@/modules/podcasts/showSearch"
import { spokenTime } from "@/modules/podcasts/spoken"
import { searchShowTranscripts } from "@/modules/podcasts/transcriptsNative"

import { PressableScale } from "./PressableScale"
import { useDebouncedSearch } from "./useDebouncedSearch"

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
  const docs = useMemo(() => (episodes ?? []).map(showDoc), [episodes])
  const byId = useMemo(
    () => new Map((episodes ?? []).map((episode) => [episode.id, episode])),
    [episodes],
  )
  const search = useCallback(
    async (typed: string): Promise<ShowFound[]> => {
      const [related, spoken] = await Promise.all([
        relatedWordsFor(typed),
        searchShowTranscripts(
          typed,
          docs.map((doc) => doc.id),
        ).catch(() => []),
      ])
      return rankShowSearch(typed, docs, spoken, related).flatMap((hit) => {
        const episode = byId.get(hit.id)
        return episode ? [{ episode, spoken: hit.spoken }] : []
      })
    },
    [docs, byId],
  )
  return useDebouncedSearch(term, search, 250)
}

/**
 * Brings the search field up under the bar when it gets the keyboard, so the keyboard covers
 * neither it nor the results. While typing or searching the list gets a window's height of room
 * below it, or a short list could not scroll that far.
 */
export function useFieldUp<T>(barHeight: number, searching: boolean) {
  const list = useRef<FlatList<T>>(null)
  const top = useRef(0)
  const [typing, setTyping] = useState(false)
  const { height } = useWindowFrame()
  return {
    list,
    fieldProps: {
      onFocus: () => {
        setTyping(true)
        requestAnimationFrame(() =>
          list.current?.scrollToOffset({
            offset: top.current - barHeight,
            animated: true,
          }),
        )
      },
      onBlur: () => setTyping(false),
      onTop: (y: number) => {
        top.current = y
      },
    },
    footer: typing || searching ? <View style={{ height }} /> : undefined,
  }
}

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
  return (
    <View
      className="px-safe-or-4 plus:px-safe-or-5 pt-5"
      onLayout={(event) => onTop(event.nativeEvent.layout.y)}
    >
      <View className="bg-secondary dark:bg-input flex-row items-center gap-2 rounded-full pl-3">
        <Icon as={Search} size={16} className="text-muted-foreground" />
        <Input
          className="min-h-11 flex-1 rounded-none bg-transparent px-0 dark:bg-transparent"
          placeholder="Search episodes and words said"
          // Larger, iOS shrinks the placeholder to fit and it sinks to the field's lower edge.
          maxFontSizeMultiplier={1.5}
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
            hitSlop={8}
          >
            <View className="size-11 items-center justify-center">
              <Icon as={X} size={16} className="text-muted-foreground" />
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
      Alert.alert("Couldn't play from there", readableError(cause)),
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

/** "Said 12 times", then the first places it is said; a tap plays from there. */
export function SpokenLines({
  episode,
  show,
  spoken,
}: {
  episode: StoredEpisode
  show: Show
  spoken: SpokenEpisodeMatch
}) {
  return (
    <View className="gap-0.5 pb-2 pl-1">
      <Text className="text-muted-foreground text-xs font-semibold">
        {spokenCount(spoken)}
      </Text>
      {spoken.hits.map((hit) => (
        <PressableScale
          key={hit.seconds}
          size="row"
          className="active:bg-secondary rounded-xl"
          accessibilityRole="button"
          accessibilityLabel={`Play ${episode.title} from ${spokenTime(hit.seconds)}`}
          onPress={() => playFrom(episode, show, hit.seconds)}
        >
          <View className="flex-row gap-2 py-1">
            <Text className="text-primary w-14 text-xs font-semibold">
              {spokenTime(hit.seconds)}
            </Text>
            <Text className="flex-1 text-sm" numberOfLines={2}>
              {hit.text}
            </Text>
          </View>
        </PressableScale>
      ))}
    </View>
  )
}
