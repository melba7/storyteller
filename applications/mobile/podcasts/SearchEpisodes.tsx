// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { useEffect, useMemo, useRef, useState } from "react"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { onceNotesAreIn, searchEpisodes } from "@/modules/podcasts/db"
import {
  type DirectoryEpisode,
  searchDirectoryEpisodes,
} from "@/modules/podcasts/directory"
import { shortLength } from "@/modules/podcasts/lengths"
import {
  type Show,
  type StoredEpisode,
  formatEpisodeDate,
  formatEpisodeLength,
} from "@/modules/podcasts/library"
import { previewHref, pushOnce } from "@/modules/podcasts/routes"
import { type EpisodeHit } from "@/modules/podcasts/search"
import {
  type FoundItem,
  foundEpisodes,
  foundPreview,
  resultLine,
} from "@/modules/podcasts/searchList"

import { EpisodePeek } from "./EpisodePeek"
import { PlayButton } from "./PlayButton"
import { PressableScale } from "./PressableScale"
import {
  RESULT_DISC,
  RESULT_WORDS,
  ResultEnd,
  ResultHeading,
  ResultLine,
  ResultWords,
  resultWords,
  useResultHeight,
} from "./ResultRow"
import { useDebouncedSearch } from "./useDebouncedSearch"
import { usePageFrame } from "./usePageFrame"

/**
 * The episodes for the words typed: the best few of Mo's own shows first (searched on the phone,
 * with typos forgiven), then all of Apple's podcasts. The phone is asked after nearly every letter,
 * Apple only once the typing rests.
 */
export function useFoundEpisodes(term: string) {
  const mine = useDebouncedSearch<EpisodeHit>(term, searchEpisodes, 120)
  // The first search of the day is answered from the titles, and once more when the notes are in.
  const again = useRef(mine.retry)
  again.current = mine.retry
  useEffect(() => {
    if (term.trim() === "") return
    return onceNotesAreIn(() => again.current())
  }, [term])
  const all = useDebouncedSearch<DirectoryEpisode>(
    term,
    searchDirectoryEpisodes,
    500,
  )
  // The words that every episode of Mo's own shows was asked for with.
  const [wholeFor, setWholeFor] = useState("")
  const whole = wholeFor === term
  const items = useMemo(
    () => foundEpisodes(mine.results, all.results, whole),
    [mine.results, all.results, whole],
  )
  return {
    items,
    searching: mine.searching || all.searching,
    error: all.error ?? mine.error,
    showMore: () => setWholeFor(term),
    retry: () => {
      mine.retry()
      all.retry()
    },
  }
}

/** One episode: a tap opens it, holding it lifts its preview and menu, the button plays it. */
function EpisodeResult({
  episode,
  show,
  title,
  line,
  imageUrl,
  href,
  last,
}: {
  /** What plays. Null for an answer without a sound's address, which only opens. */
  episode: StoredEpisode | null
  show: Show | null
  title: string
  line: string
  imageUrl: string | null
  /** The preview of an episode that is not in the library. */
  href?: ReturnType<typeof previewHref>
  last: boolean
}) {
  const router = useRouter()
  const { width } = usePageFrame()
  const height = useResultHeight()
  const words = (
    <PressableScale
      size="row"
      style={{ ...RESULT_WORDS, width: resultWords(width), height }}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${line}`}
      {...(!episode && href ? { onPress: () => pushOnce(router, href) } : {})}
    >
      <ResultWords imageUrl={imageUrl} title={title} line={line} />
    </PressableScale>
  )
  return (
    <View style={{ width, height }}>
      {episode ? (
        <>
          <EpisodePeek
            episode={episode}
            show={show}
            imageUrl={imageUrl}
            {...(href ? { href } : {})}
          >
            {words}
          </EpisodePeek>
          <ResultEnd>
            <PlayButton episode={episode} show={show} size={RESULT_DISC} />
          </ResultEnd>
        </>
      ) : (
        words
      )}
      {last ? null : <ResultLine />}
    </View>
  )
}

/** One row of what `useFoundEpisodes` gives, at the sides of its page or half. */
export function FoundEpisodeItem({
  item,
  showById,
  first,
  busy,
  onMore,
}: {
  item: FoundItem
  showById: ReadonlyMap<string, Show>
  /** The first of its column. */
  first: boolean
  busy: boolean
  onMore: () => void
}) {
  const segments = useSegments()
  const { accent } = useTone()
  switch (item.kind) {
    case "heading":
      return <ResultHeading title={item.title} first={first} busy={busy} />
    case "more":
      return (
        <Pressable
          className="justify-center active:opacity-60"
          style={{ minHeight: BUTTON.touch }}
          accessibilityRole="button"
          onPress={onMore}
        >
          <Text variant="second" style={{ color: accent }}>
            {`Show ${item.count} More`}
          </Text>
        </Pressable>
      )
    case "mine": {
      const { episode, showTitle, showImageUrl } = item.hit
      return (
        <EpisodeResult
          episode={episode}
          show={showById.get(episode.showId) ?? null}
          title={episode.title}
          line={resultLine(
            formatEpisodeDate(episode.publishedAt),
            formatEpisodeLength(episode),
            showTitle,
          )}
          imageUrl={episode.imageUrl ?? showImageUrl}
          last={item.last}
        />
      )
    }
    case "all": {
      const { found, last } = item
      const preview = foundPreview(found)
      return (
        <EpisodeResult
          episode={preview?.episode ?? null}
          show={preview?.show ?? null}
          title={found.title}
          line={resultLine(
            formatEpisodeDate(found.publishedAt),
            shortLength(found.durationSeconds),
            found.showTitle,
          )}
          imageUrl={found.imageUrl}
          href={previewHref(segments, found.feedUrl, {
            guid: found.guid,
            audioUrl: found.audioUrl,
          })}
          last={last}
        />
      )
    }
  }
}
