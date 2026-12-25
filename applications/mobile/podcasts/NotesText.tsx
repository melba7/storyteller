// LOFI-FORK: an episode's notes, on its page and in the player (see FORK.md).
import { useMemo } from "react"
import { Alert, Linking } from "react-native"

import { Text } from "@/components/ui/text"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { notesParagraphs } from "@/modules/podcasts/notesTimes"
import { player } from "@/modules/podcasts/playerInstance"

/** Between two paragraphs. */
export const NOTES_APART = 12

/** The paragraphs of the notes as text. Its links open, and its times play from there. */
export function NotesText({
  episode,
  show,
  variant,
  ink,
  accent,
}: {
  episode: StoredEpisode
  show: Show | null
  variant: "body" | "second"
  ink: string
  /** The colour of links and times. */
  accent: string
}) {
  const { notes, durationSeconds } = episode
  const paragraphs = useMemo(
    () => notesParagraphs(notes, durationSeconds),
    [notes, durationSeconds],
  )
  function playFrom(seconds: number) {
    player
      .playFrom(episode, show, seconds)
      .catch((cause: unknown) =>
        Alert.alert("The Episode Didn’t Start", readableError(cause)),
      )
  }
  return paragraphs.map((pieces, index) => (
    <Text key={index} variant={variant} selectable style={{ color: ink }}>
      {pieces.map((piece, at) =>
        piece.type === "text" ? (
          piece.text
        ) : piece.type === "link" ? (
          <Text
            key={at}
            variant={variant}
            style={{ color: accent }}
            accessibilityRole="link"
            // A link the phone can't open is ignored; there is nothing useful to say.
            onPress={() => void Linking.openURL(piece.url).catch(() => {})}
          >
            {piece.text}
          </Text>
        ) : (
          <Text
            key={at}
            variant={variant}
            style={{ color: accent, fontVariant: ["tabular-nums"] }}
            accessibilityRole="button"
            accessibilityLabel={`Play from ${piece.text}`}
            onPress={() => playFrom(piece.seconds)}
          >
            {piece.text}
          </Text>
        ),
      )}
    </Text>
  ))
}
