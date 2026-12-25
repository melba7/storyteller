// LOFI-FORK: an episode in the left half of the open phone (see docs/POLISH-DESIGN.md, FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { CloudOff, SearchX } from "lucide-react-native"
import { useHeaderHeight } from "expo-router/react-navigation"
import Animated, { FadeIn } from "react-native-reanimated"

import { useHalf } from "@/apple-look/Halves"
import { useTone } from "@/apple-look/Tone"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { MOVE } from "@/apple-look/look"
import { useWhenSeen } from "@/apple-look/useWhenSeen"
import { episodeTop } from "@/modules/podcasts/episodePage"

import { EmptyState } from "./EmptyState"
import { EpisodeBody } from "./EpisodeBody"
import { PaneScroll } from "./PaneScroll"
import { type EpisodeOnPage, useEpisodePage } from "./useEpisodePage"

/** How large the picture is here, and how far the page's first row is pulled up under the bar. */
export function useEpisodeTop() {
  const room = useWindowFrame()
  const height = useHeaderHeight()
  const atSide = useWhenSeen(useVerticalBarEdgeIOS()) !== null
  const beside = useHalf() === "left"
  const { side, top } = episodeTop(room, beside, { height, atSide })
  return { side, marginTop: top - height, barHeight: height }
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
  const { side, marginTop, barHeight } = useEpisodeTop()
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
            side={side}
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
