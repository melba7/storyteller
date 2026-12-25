import { useHeaderHeight } from "expo-router/react-navigation"
// LOFI-FORK: an episode in the left half of the open phone (see docs/POLISH-DESIGN.md, FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { CloudOff, SearchX } from "lucide-react-native"
import { useWindowDimensions } from "react-native"
import Animated, { FadeIn } from "react-native-reanimated"

import { useHalf } from "@/apple-look/Halves"
import { useTone } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { lyingFold } from "@/apple-look/foldRules"
import { MOVE } from "@/apple-look/look"
import { useHalfFolded } from "@/apple-look/useHalfFolded"
import { useWhenSeen } from "@/apple-look/useWhenSeen"
import { episodeTop, titleLines } from "@/modules/podcasts/episodePage"

import { EmptyState } from "./EmptyState"
import { EpisodeBody } from "./EpisodeBody"
import { useEpisodeColumn } from "./EpisodeSection"
import { PaneScroll } from "./PaneScroll"
import { type EpisodeOnPage, useEpisodePage } from "./useEpisodePage"

/** Text of the app grows no further than this (components/ui/text.tsx). */
const MOST_SCALE = 2

/**
 * How large the picture over this title is, where the words stand, and how far the page's first row
 * is pulled up under the bar.
 */
export function useEpisodeTop(title = "") {
  const room = useWindowFrame()
  const height = useHeaderHeight()
  const atSide = useWhenSeen(useVerticalBarEdgeIOS()) !== null
  const beside = useHalf() === "left"
  const column = useEpisodeColumn()
  const scale = Math.min(useWindowDimensions().fontScale, MOST_SCALE)
  const bent = useHalfFolded()
  const place = episodeTop(
    room,
    beside,
    { height, atSide },
    { lines: titleLines(title, column, scale), scale },
    bent ? lyingFold(room) : null,
  )
  return { place, marginTop: place.top - height, barHeight: height }
}

/**
 * An episode beside the list it was chosen from. It scrolls by itself. A tap on another row of the
 * list changes `id`, and the new episode takes the old one's place with a short fade.
 */
export function EpisodePane({ id }: { id: string }) {
  return <EpisodeInPane {...useEpisodePage(id)} />
}

export function EpisodeInPane({
  episode,
  show,
  loading,
  problem,
}: EpisodeOnPage) {
  const tone = useTone()
  const { place, marginTop, barHeight } = useEpisodeTop(episode?.title)
  if (!episode && loading) return null
  return (
    <PaneScroll
      // Another episode starts at its own top.
      key={episode?.id ?? "none"}
      color={tone.page}
      barHeight={barHeight}
    >
      {episode ? (
        <Animated.View
          entering={FadeIn.duration(MOVE.quick)}
          style={{ marginTop }}
        >
          <EpisodeBody
            episode={episode}
            show={show}
            place={place}
            problem={problem}
          />
        </Animated.View>
      ) : (
        <EmptyState
          icon={problem ? CloudOff : SearchX}
          title={problem ? "This Episode Didn't Open" : "Episode Not Found"}
          body={problem ?? "This episode isn't in your library."}
        />
      )}
    </PaneScroll>
  )
}
