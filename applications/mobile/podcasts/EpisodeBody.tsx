// LOFI-FORK: an episode's page, from its picture to its last section (see docs/POLISH-DESIGN.md,
// FORK.md).
import { Link, useRouter, useSegments } from "expo-router"
import { ChevronRight } from "lucide-react-native"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { BUTTON, COVER_SHADOW, RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { episodeLine } from "@/modules/podcasts/episodePage"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { peopleForEpisode } from "@/modules/podcasts/people"
import { pushOnce, showHref, timedPress } from "@/modules/podcasts/routes"

import { AdsFound } from "./AdsFound"
import { Artwork } from "./Artwork"
import { DownloadStatusLine } from "./DownloadButton"
import { EpisodeActions } from "./EpisodeActions"
import { EpisodeBookmarks } from "./EpisodeBookmarks"
import { EpisodeChapters } from "./EpisodeChapters"
import { EpisodeInformation } from "./EpisodeInformation"
import { EpisodeNotes } from "./EpisodeNotes"
import { EpisodePeople } from "./EpisodePeople"
import { useEpisodeColumn } from "./EpisodeSection"
import { EpisodeTranscript } from "./EpisodeTranscript"
import { SFIcon } from "./SFIcon"
import { usePageFrame } from "./usePageFrame"

/** The distances of Apple's page, in points. */
const UNDER_PICTURE = 45
const UNDER_TITLE = 12
const OVER_BUTTONS = 24
const UNDER_BUTTONS = 25
const SHOW_COVER = 32

/** The show's small cover and its name. They open the show. */
function ShowLink({ show }: { show: Show }) {
  const router = useRouter()
  const segments = useSegments()
  const tone = useTone()
  return (
    <Pressable
      className="flex-row items-center gap-2.5 self-start active:opacity-60"
      style={{ minHeight: SHOW_COVER }}
      hitSlop={(BUTTON.touch - SHOW_COVER) / 2}
      accessibilityRole="link"
      accessibilityLabel={`Open the show ${show.title}`}
      onPress={timedPress(() => pushOnce(router, showHref(segments, show.id)))}
    >
      <Artwork
        uri={show.imageUrl}
        size={SHOW_COVER}
        className="rounded-[5px]"
      />
      <Text
        variant="body"
        className="shrink"
        style={{ color: tone.quiet }}
        numberOfLines={1}
      >
        {show.title}
      </Text>
      <SFIcon
        name="chevron.right"
        size={13}
        color={tone.quiet}
        fallback={ChevronRight}
      />
    </Pressable>
  )
}

/**
 * All of an episode's page: its picture, the date, the title and the show, the buttons, the notes,
 * and under them only the sections that there is something for. `side` is how large the picture is.
 */
export function EpisodeBody({
  episode,
  show,
  side,
  problem,
}: {
  episode: StoredEpisode
  show: Show | null
  side: number
  /** Why the whole episode could not be read. */
  problem: string | null
}) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  const column = useEpisodeColumn()
  const line = episodeLine(episode, Date.now())
  return (
    <View
      className="items-center"
      style={{ paddingLeft: left, paddingRight: right }}
    >
      <View
        style={{ borderRadius: RADIUS.picture, boxShadow: COVER_SHADOW }}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Artwork of ${episode.title}`}
      >
        <Link.AppleZoomTarget>
          <Artwork
            uri={episode.imageUrl ?? show?.imageUrl ?? null}
            size={side}
            className="rounded-[10px]"
          />
        </Link.AppleZoomTarget>
      </View>
      <View style={{ width: column, paddingTop: UNDER_PICTURE }}>
        {line ? (
          <Text variant="pill" className="pb-1" style={{ color: tone.quiet }}>
            {line}
          </Text>
        ) : null}
        <Text
          variant="pageTitle"
          style={{ color: tone.ink }}
          accessibilityRole="header"
        >
          {episode.title}
        </Text>
        {show ? (
          <View style={{ paddingTop: UNDER_TITLE }}>
            <ShowLink show={show} />
          </View>
        ) : null}
        <View className="gap-2.5" style={{ paddingTop: OVER_BUTTONS }}>
          <EpisodeActions episode={episode} show={show} />
          <DownloadStatusLine episode={episode} />
        </View>
        <View style={{ paddingTop: UNDER_BUTTONS }}>
          <EpisodeNotes episode={episode} show={show} problem={problem} />
        </View>
        <EpisodeChapters episodeId={episode.id} />
        <AdsFound episode={episode} show={show} />
        <EpisodeBookmarks episode={episode} show={show} />
        {/* A list's row does not have its people. */}
        {episode.partial ? null : (
          <EpisodePeople
            people={peopleForEpisode(episode, show)}
            funding={show?.funding ?? []}
          />
        )}
        <EpisodeTranscript episode={episode} />
        <EpisodeInformation episode={episode} show={show} />
      </View>
    </View>
  )
}
