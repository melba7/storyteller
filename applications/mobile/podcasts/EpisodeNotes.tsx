// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { useMemo } from "react"
import { Alert, Linking, View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { notesParagraphs } from "@/modules/podcasts/notesTimes"
import { player } from "@/modules/podcasts/playerInstance"

/** Between two paragraphs, and over the first one. */
const APART = 12
const OVER = 25

/**
 * What the episode is about, as plain text on the page's ground. Its links open, and its times play
 * from there. A list's row has only the start of the notes, so until the page has read the whole
 * episode quiet bars stand here. An episode without notes has nothing here, and no gap.
 */
export function EpisodeNotes({
  episode,
  show,
  problem,
}: {
  episode: StoredEpisode
  show: Show | null
  /** Why the whole episode could not be read. */
  problem: string | null
}) {
  const tone = useTone()
  const { notes, durationSeconds, partial } = episode
  const paragraphs = useMemo(
    () => (partial ? [] : notesParagraphs(notes, durationSeconds)),
    [notes, durationSeconds, partial],
  )
  if (partial) {
    return (
      <View style={{ paddingTop: OVER }}>
        {problem ? (
          <Text variant="body" style={{ color: tone.quiet }}>
            The notes couldn&apos;t be loaded.
          </Text>
        ) : (
          <SkeletonGroup className="gap-2.5 py-1">
            <Skeleton width="100%" height={14} />
            <Skeleton width="92%" height={14} />
            <Skeleton width="58%" height={14} />
          </SkeletonGroup>
        )}
      </View>
    )
  }
  if (paragraphs.length === 0) return null

  function playFrom(seconds: number) {
    player
      .playFrom(episode, show, seconds)
      .catch((cause: unknown) =>
        Alert.alert("The Episode Didn't Start", readableError(cause)),
      )
  }
  return (
    <View style={{ gap: APART, paddingTop: OVER }}>
      {paragraphs.map((pieces, index) => (
        <Text key={index} variant="body" selectable style={{ color: tone.ink }}>
          {pieces.map((piece, at) =>
            piece.type === "text" ? (
              piece.text
            ) : piece.type === "link" ? (
              <Text
                key={at}
                variant="body"
                style={{ color: tone.accent }}
                accessibilityRole="link"
                // A link the phone can't open is ignored; there is nothing useful to say.
                onPress={() => void Linking.openURL(piece.url).catch(() => {})}
              >
                {piece.text}
              </Text>
            ) : (
              <Text
                key={at}
                variant="body"
                style={{ color: tone.accent, fontVariant: ["tabular-nums"] }}
                accessibilityRole="button"
                accessibilityLabel={`Play from ${piece.text}`}
                onPress={() => playFrom(piece.seconds)}
              >
                {piece.text}
              </Text>
            ),
          )}
        </Text>
      ))}
    </View>
  )
}
