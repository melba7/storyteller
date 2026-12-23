// LOFI-FORK: tells the Home Screen widget which episode plays (see FORK.md).
import { continueLink } from "./continueLink"
import type { WidgetItem } from "./index"
import type { PlayerView } from "./playback"
import { isPreviewId } from "./preview"

/** The part of the native module that keeps what the widget shows. */
export type WidgetKeeper = { keepForWidget(item: WidgetItem): Promise<void> }

/**
 * Watches the player for the widget. An episode is told when it starts to play, and once when the
 * app only remembers it after a start, so a new widget is not empty. One that is heard is not
 * brought back by that, and one of a show that is not followed is left out: it could not be found
 * again after a restart.
 */
export function continueEpisode(
  keeper: WidgetKeeper,
): (view: PlayerView) => void {
  let told = ""
  let played = false
  return ({ episode, show, isPlaying }) => {
    if (!episode || isPreviewId(episode.id)) return
    const what = `${episode.id} ${episode.title}`
    const starts = isPlaying && !played
    played = isPlaying
    if (what === told && !starts) return
    if (episode.played && !isPlaying) return
    told = what
    keeper
      .keepForWidget({
        kind: "episode",
        title: episode.title,
        by: show?.title ?? "",
        link: continueLink({ episode: episode.id }),
        cover: episode.imageUrl ?? show?.imageUrl ?? null,
        episodeId: episode.id,
        playing: isPlaying,
      })
      .catch((cause: unknown) => {
        console.warn("The widget was not told what plays", cause)
      })
  }
}
