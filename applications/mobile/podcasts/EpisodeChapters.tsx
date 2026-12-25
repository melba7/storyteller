// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { currentChapterIndex } from "@/modules/podcasts/chapters"
import { formatTime } from "@/modules/podcasts/playbackRules"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"

import { EpisodeLine, EpisodeSection } from "./EpisodeSection"
import { useChapters } from "./useChapters"

/** The chapters of the episode when it is the one the player has loaded; a tap plays one. */
export function EpisodeChapters({ episodeId }: { episodeId: string }) {
  const tone = useTone()
  const chapters = useChapters(episodeId)
  // Only the number of the chapter that plays: the page draws again when it changes, not at
  // every tick of the player's clock.
  const playing = usePlayerValue((view) =>
    chapters.length > 0 && view.episode?.id === episodeId
      ? currentChapterIndex(chapters, view.position)
      : -1,
  )
  if (chapters.length === 0) return null
  return (
    <EpisodeSection title="Chapters">
      {chapters.map((chapter, index) => (
        <EpisodeLine
          // Two chapters can start on the same second in a sloppy chapter file.
          key={`${chapter.start}-${index}`}
          last={index === chapters.length - 1}
          label={`Play chapter ${chapter.title} from ${formatTime(chapter.start)}`}
          onPress={() => {
            void player.seekTo(chapter.start)
            void player.play()
          }}
        >
          <Text
            variant={index === playing ? "rowTitle" : "body"}
            className="flex-1"
            style={{ color: index === playing ? tone.accent : tone.ink }}
            numberOfLines={2}
          >
            {chapter.title}
          </Text>
          <Text
            variant="second"
            style={{ color: tone.quiet, fontVariant: ["tabular-nums"] }}
          >
            {formatTime(chapter.start)}
          </Text>
        </EpisodeLine>
      ))}
    </EpisodeSection>
  )
}
