// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { MessageSquareOff } from "lucide-react-native"
import { ScrollView, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { type TranscriptRoom } from "@/modules/podcasts/transcriptFrame"

import { EmptyState } from "./EmptyState"
import { TranscriptLines } from "./TranscriptLines"
import { useSheet } from "./playerSheetContext"
import { useKeepAwakeWhile } from "./useKeepAwakeWhile"
import { type Reading } from "./useReading"
import { useTranscriptLines } from "./useTranscriptLines"

/** The words' own keep-awake tag, so they never switch off another screen's. */
const KEEP_AWAKE_TAG = "podcasts-transcript"

/** The lines drawn while the transcript loads. */
const LINE_WIDTHS = ["92%", "78%", "85%", "64%", "88%", "52%"] as const

/**
 * The words, on a page or in a panel: still lines while they load, then the transcript or why there
 * is none. One reads along with the voice, so the screen stays on while there is sound.
 */
export function TranscriptView({
  episode,
  room,
  reading,
}: {
  episode: StoredEpisode
  room: TranscriptRoom
  reading: Reading
}) {
  const sheet = useSheet()
  useKeepAwakeWhile(
    usePlayerValue((v) => v.isPlaying),
    KEEP_AWAKE_TAG,
  )
  const state = useTranscriptLines(episode)
  if (state.status === "done" && state.lines !== null) {
    return (
      <TranscriptLines
        lines={state.lines}
        episode={episode}
        partial={state.partial ?? null}
        room={room}
        reading={reading}
      />
    )
  }
  return (
    <View className="absolute" style={room.text}>
      {state.status === "loading" ? (
        <View style={{ paddingTop: room.padTop }}>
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
