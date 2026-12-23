// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CaptionsOff, SearchX } from "lucide-react-native"
import { useEffect, useState } from "react"
import { Alert, View } from "react-native"

import { Text } from "@/components/ui/text"
import { readableError } from "@/modules/podcasts/nativeError"
import { player } from "@/modules/podcasts/playerInstance"
import { SPOKEN_EMPTY_NOTE, spokenTime } from "@/modules/podcasts/spoken"
import { type SpokenResult } from "@/modules/podcasts/spokenSearch"
import { listTranscripts } from "@/modules/podcasts/transcriptsNative"

import { Artwork } from "./Artwork"
import { EmptyState } from "./EmptyState"
import { PressableScale } from "./PressableScale"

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
      Alert.alert("Couldn't play from there", readableError(cause)),
    )
}

/** The notes above the spoken-word results: nothing transcribed yet, or nothing found. */
export function SpokenNotes({
  results,
  typed,
  waiting,
}: {
  results: SpokenResult[]
  typed: boolean
  /** A search is running or has failed, so the screen says that instead. */
  waiting: boolean
}) {
  const anyTranscribed = useAnyTranscribed()
  return anyTranscribed === false ? (
    <EmptyState
      icon={CaptionsOff}
      title="No transcripts yet"
      body={SPOKEN_EMPTY_NOTE}
    />
  ) : typed && !waiting && results.length === 0 ? (
    <EmptyState
      icon={SearchX}
      title="Nothing said like that"
      body="Only the episodes on this phone are searched here."
    />
  ) : null
}

/** One episode of the spoken-word results, then the lines where the words were said. */
export function SpokenGroup({ item }: { item: SpokenResult }) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-3">
        <Artwork
          uri={item.episode.imageUrl ?? item.show?.imageUrl ?? null}
          size={40}
        />
        <View className="flex-1">
          <Text className="font-semibold" numberOfLines={2}>
            {item.episode.title}
          </Text>
          {item.show ? (
            <Text className="text-muted-foreground text-sm" numberOfLines={1}>
              {item.show.title}
            </Text>
          ) : null}
        </View>
      </View>
      {item.hits.map((hit) => (
        <PressableScale
          key={hit.seconds}
          size="row"
          className="active:bg-secondary rounded-xl"
          accessibilityRole="button"
          accessibilityLabel={`Play ${item.episode.title} from ${spokenTime(hit.seconds)}`}
          onPress={() => playFrom(item, hit.seconds)}
        >
          <View className="px-1 py-1">
            <Text className="text-muted-foreground text-xs">
              {spokenTime(hit.seconds)}
            </Text>
            <Text className="text-sm" numberOfLines={3}>
              {[hit.before, hit.text, hit.after]
                .filter((line) => line !== "")
                .join(" ")}
            </Text>
          </View>
        </PressableScale>
      ))}
    </View>
  )
}
