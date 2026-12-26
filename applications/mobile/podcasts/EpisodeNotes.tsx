// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { NOTES_APART, NotesText } from "./NotesText"

/** Over the first paragraph. */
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
  if (episode.partial) {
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
  if (episode.notes.trim() === "") return null
  return (
    <View style={{ gap: NOTES_APART, paddingTop: OVER }}>
      <NotesText
        episode={episode}
        show={show}
        variant="body"
        ink={tone.ink}
        accent={tone.accent}
      />
    </View>
  )
}
