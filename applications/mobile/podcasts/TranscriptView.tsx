// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { MessageSquareOff } from "lucide-react-native"
import { ScrollView, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { type TranscriptFrame } from "@/modules/podcasts/transcriptFrame"

import { EmptyState } from "./EmptyState"
import { TranscriptLines } from "./TranscriptLines"
import { useSheet } from "./playerSheetContext"
import { useTranscriptLines } from "./useTranscriptLines"

/** The lines drawn while the transcript loads. */
const LINE_WIDTHS = ["92%", "78%", "85%", "64%", "88%", "52%"] as const

/** The words of the page: still lines while they load, then the transcript or why there is none. */
export function TranscriptView({
  episode,
  frame,
  find,
  searching,
  onSearchEnd,
}: {
  episode: StoredEpisode
  frame: TranscriptFrame
  /** The words the search begins with. */
  find: string
  /** The search field is open. */
  searching: boolean
  onSearchEnd: () => void
}) {
  const sheet = useSheet()
  const state = useTranscriptLines(episode)
  if (state.status === "done" && state.lines !== null) {
    return (
      <TranscriptLines
        lines={state.lines}
        episode={episode}
        partial={state.partial ?? null}
        frame={frame}
        find={find}
        searching={searching}
        onSearchEnd={onSearchEnd}
      />
    )
  }
  return (
    <View className="absolute" style={frame.text}>
      {state.status === "loading" ? (
        <View style={{ paddingTop: frame.padTop }}>
          <SkeletonGroup className="gap-5">
            {LINE_WIDTHS.map((line) => (
              <Skeleton key={line} width={line} height={24} />
            ))}
          </SkeletonGroup>
        </View>
      ) : (
        <ScrollView contentContainerClassName="grow justify-center">
          <EmptyState
            icon={MessageSquareOff}
            title="No Transcript"
            {...(state.lines === null ? { body: state.reason } : {})}
            // Only the feed's file can be asked for again: the phone's own comes by itself.
            {...(episode.transcriptUrl
              ? { action: { label: "Try Again", onPress: state.retry } }
              : {})}
            colors={sheet}
          />
        </ScrollView>
      )}
    </View>
  )
}
