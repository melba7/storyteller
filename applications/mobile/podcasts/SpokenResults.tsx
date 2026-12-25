// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CaptionsOff, SearchX } from "lucide-react-native"
import { useEffect, useState } from "react"
import { Alert, Pressable, View, useWindowDimensions } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { CHOSEN, ORDER_WORDS } from "@/modules/podcasts/episodeRowSize"
import { readableError } from "@/modules/podcasts/nativeError"
import { orderRowHeight } from "@/modules/podcasts/playerFrame"
import { player } from "@/modules/podcasts/playerInstance"
import {
  SPOKEN_EMPTY_NOTE,
  type SpokenFound,
  spokenTime,
} from "@/modules/podcasts/spoken"
import {
  type SpokenResult,
  searchSpoken,
} from "@/modules/podcasts/spokenSearch"
import { listTranscripts } from "@/modules/podcasts/transcriptsNative"

import { EmptyState } from "./EmptyState"
import { PressableScale } from "./PressableScale"
import { ResultLine } from "./ResultRow"
import { OrderRowLook } from "./RowLook"
import { pick } from "./haptics"
import { useDebouncedSearch } from "./useDebouncedSearch"

/** Searches the words said in the episodes on this phone. */
export function useSpoken(term: string) {
  return useDebouncedSearch(term, searchSpoken, 400)
}

/** True once at least one episode on the phone has a finished transcript (null: not known yet). */
function useAnyTranscribed(): boolean | null {
  const [any, setAny] = useState<boolean | null>(null)
  useEffect(() => {
    let cancelled = false
    listTranscripts().then(
      (infos) => {
        if (!cancelled) setAny(infos.some((info) => info.state === "done"))
      },
      () => {
        if (!cancelled) setAny(null)
      },
    )
    return () => {
      cancelled = true
    }
  }, [])
  return any
}

function playFrom({ episode, show }: SpokenResult, seconds: number) {
  player
    .playFrom(episode, show, seconds)
    .catch((cause: unknown) =>
      Alert.alert("The Episode Didn't Start", readableError(cause)),
    )
}

/** What stands in place of the lines when there are none. */
export function SpokenNothing({ onPodcasts }: { onPodcasts: () => void }) {
  const anyTranscribed = useAnyTranscribed()
  return (
    <EmptyState
      {...(anyTranscribed === false
        ? {
            icon: CaptionsOff,
            title: "No Transcripts Yet",
            body: SPOKEN_EMPTY_NOTE,
          }
        : {
            icon: SearchX,
            title: "No Lines Found",
            body: "Only the episodes on this phone are searched here.",
          })}
      action={{ label: "Search Podcasts", onPress: onPodcasts }}
    />
  )
}

/** One place where the words were said: when, and the line with the ones around it. */
export function SpokenLine({
  item,
  hit,
  last,
}: {
  item: SpokenResult
  hit: SpokenFound
  last: boolean
}) {
  const { accent } = useTone()
  return (
    <View>
      <PressableScale
        size="row"
        style={{ flexDirection: "row", paddingVertical: 11 }}
        accessibilityRole="button"
        accessibilityLabel={`Play ${item.episode.title} from ${spokenTime(hit.seconds)}: ${hit.text}`}
        onPress={() => playFrom(item, hit.seconds)}
      >
        <Text
          variant="time"
          style={{
            minWidth: ORDER_WORDS,
            paddingRight: 6,
            paddingTop: 2,
            color: accent,
            fontVariant: ["tabular-nums"],
          }}
        >
          {spokenTime(hit.seconds)}
        </Text>
        <Text
          variant="second"
          className="text-muted-foreground flex-1"
          numberOfLines={4}
        >
          {hit.before ? `${hit.before} ` : ""}
          <Text variant="second" className="text-foreground">
            {hit.text}
          </Text>
          {hit.after ? ` ${hit.after}` : ""}
        </Text>
      </PressableScale>
      {last ? null : <ResultLine from={ORDER_WORDS} />}
    </View>
  )
}

/** One episode of the spoken-word results, then the lines where the words were said. */
export function SpokenGroup({ item }: { item: SpokenResult }) {
  const { fontScale } = useWindowDimensions()
  return (
    <View className="pt-4">
      <View style={{ height: orderRowHeight(fontScale) }} accessible>
        <OrderRowLook
          uri={item.episode.imageUrl ?? item.show?.imageUrl ?? null}
          title={item.episode.title}
          text={item.show?.title ?? ""}
        />
      </View>
      {item.hits.map((hit, index) => (
        <SpokenLine
          key={hit.seconds}
          item={item}
          hit={hit}
          last={index === item.hits.length - 1}
        />
      ))}
    </View>
  )
}

/** The episodes in which the words were said: the left half of the open phone. */
export function SpokenEpisodes({
  items,
  chosen,
  onChoose,
}: {
  items: readonly SpokenResult[]
  /** The one whose lines stand in the right half. */
  chosen: string | null
  onChoose: (episodeId: string) => void
}) {
  const { card } = useTone()
  const { fontScale } = useWindowDimensions()
  return (
    <View className="gap-1 pt-3" accessibilityRole="tablist">
      {items.map((item) => {
        const { episode, show, hits } = item
        const selected = episode.id === chosen
        const places = hits.length === 1 ? "1 place" : `${hits.length} places`
        return (
          <Pressable
            key={episode.id}
            className="active:opacity-60"
            style={{
              height: orderRowHeight(fontScale) + 12,
              marginHorizontal: -CHOSEN.margin,
              paddingHorizontal: CHOSEN.margin,
              borderRadius: CHOSEN.corner,
              backgroundColor: selected ? card : "transparent",
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${episode.title}, ${places}`}
            onPress={() => {
              if (!selected) pick()
              onChoose(episode.id)
            }}
          >
            <OrderRowLook
              uri={episode.imageUrl ?? show?.imageUrl ?? null}
              title={episode.title}
              text={show ? `${places} · ${show.title}` : places}
            />
          </Pressable>
        )
      })}
    </View>
  )
}
