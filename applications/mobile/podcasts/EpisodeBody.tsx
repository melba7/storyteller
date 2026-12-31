// LOFI-FORK: an episode's page, from its picture to its last section (see docs/POLISH-DESIGN.md,
// FORK.md).
import { Link, useRouter, useSegments } from "expo-router"
import { ChevronRight } from "lucide-react-native"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { BUTTON, COVER_SHADOW, RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import {
  EPISODE_HEAD,
  type EpisodeTop,
  episodeLine,
} from "@/modules/podcasts/episodePage"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { peopleForEpisode } from "@/modules/podcasts/people"
import { pushOnce, showHref, timedPress } from "@/modules/podcasts/routes"

import { AdsFound } from "./AdsFound"
import { Artwork } from "./Artwork"
import { EpisodeActions } from "./EpisodeActions"
import { EpisodeBookmarks } from "./EpisodeBookmarks"
import { EpisodeChapters } from "./EpisodeChapters"
import { EpisodeInformation } from "./EpisodeInformation"
import { EpisodeNotes } from "./EpisodeNotes"
import { EpisodePeople } from "./EpisodePeople"
import { useEpisodeColumn } from "./EpisodeSection"
import { EpisodeStatusLine } from "./EpisodeStatusLine"
import { EpisodeTranscript } from "./EpisodeTranscript"
import { SFIcon } from "./SFIcon"
import { useMinuteNow } from "./useMinuteNow"
import { usePageFrame } from "./usePageFrame"

/** Between the buttons and the line that is there while something happens to the episode. */
const UNDER_HEAD = 10

/** The show's small cover and its name. They open the show. */
function ShowLink({ show }: { show: Show }) {
  const router = useRouter()
  const segments = useSegments()
  const tone = useTone()
  return (
    <Pressable
      className="max-w-full flex-row items-center gap-2.5 self-start active:opacity-60"
      style={{ minHeight: EPISODE_HEAD.show }}
      hitSlop={(BUTTON.touch - EPISODE_HEAD.show) / 2}
      accessibilityRole="link"
      accessibilityLabel={`Open the show ${show.title}`}
      onPress={timedPress(() => pushOnce(router, showHref(segments, show.id)))}
    >
      <Artwork
        uri={show.imageUrl}
        size={EPISODE_HEAD.show}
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
 * and under them only the sections that there is something for. `place` is how large the picture is
 * and whether the words stand under it or, on a phone on its side, at its right.
 */
export function EpisodeBody({
  episode,
  show,
  place: { side, across, gap },
  problem,
}: {
  episode: StoredEpisode
  show: Show | null
  place: EpisodeTop
  /** Why the whole episode could not be read. */
  problem: string | null
}) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  const column = useEpisodeColumn()
  const line = episodeLine(episode, useMinuteNow())
  return (
    <View
      className="items-center"
      style={{ paddingLeft: left, paddingRight: right }}
    >
      <View style={{ width: column }}>
        <View style={{ gap: UNDER_HEAD }}>
          <View
            className={across ? "flex-row" : "items-center"}
            style={{ gap }}
          >
            <View
              style={{
                alignSelf: across ? "flex-start" : "center",
                borderRadius: RADIUS.picture,
                boxShadow: COVER_SHADOW,
              }}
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
            {/* Beside the picture the buttons end where it ends. */}
            <View
              style={across ? { flex: 1, minHeight: side } : { width: "100%" }}
            >
              {line ? (
                <Text
                  variant="pill"
                  style={{
                    color: tone.quiet,
                    paddingBottom: EPISODE_HEAD.underDate,
                  }}
                >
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
                <View style={{ paddingTop: EPISODE_HEAD.underTitle }}>
                  <ShowLink show={show} />
                </View>
              ) : null}
              <View
                style={{
                  paddingTop: EPISODE_HEAD.overButtons,
                  marginTop: "auto",
                }}
              >
                <EpisodeActions episode={episode} show={show} />
              </View>
            </View>
          </View>
          <EpisodeStatusLine key={episode.id} episodeId={episode.id} />
        </View>
        <EpisodeNotes episode={episode} show={show} problem={problem} />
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
