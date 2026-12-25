// LOFI-FORK: the buttons at the top of a show's page (see docs/POLISH-DESIGN.md, FORK.md).
import { Pause, Play, Plus } from "lucide-react-native"
import { useMemo } from "react"
import { View } from "react-native"

import { MainPill, RoundButton } from "@/apple-look/Buttons"
import { BUTTON } from "@/apple-look/look"
import { capsuleLook, showPlayTarget } from "@/modules/podcasts/episodeRowLook"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalFeedUrl } from "@/modules/podcasts/localFiles"

import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { NewDownloads } from "./ShowSwitches"
import { useEpisodeSpeed } from "./useListenSpeed"

interface Props {
  show: Show
  /** The show's episodes, or null while they are read. */
  episodes: readonly StoredEpisode[] | null
  /** For a show that is not followed. */
  onFollow: (() => void) | undefined
  /** The follow is being saved. */
  busy: boolean
}

/** The white pill and the round button beside it. */
export function ShowHeadButtons(props: Props) {
  const { episodes, onFollow } = props
  return (
    <View
      className="flex-row items-center"
      style={{ gap: BUTTON.besidePill, maxWidth: "100%" }}
    >
      <HeadPill {...props} />
      {/* The pill itself follows a feed without episodes. */}
      {onFollow && episodes?.length === 0 ? null : <BesidePill {...props} />}
    </View>
  )
}

/**
 * The white pill: Latest Episode, Resume or Play, and Follow for a feed that has no episode yet. Dim
 * when there is nothing to play, and while a feed is on its way. The phone's own episodes are read
 * in a moment, and the pill must not blink for that.
 */
function HeadPill({ show, episodes, onFollow, busy }: Props) {
  const target = useMemo(() => showPlayTarget(episodes ?? []), [episodes])
  const status = useEpisodeStatus(target?.episode.id ?? "")
  const speed = useEpisodeSpeed({ id: target?.episode.id ?? "" }, show)
  const playing = status !== "idle"
  const left =
    target?.kind === "resume" ? capsuleLook(target.episode, speed) : null
  const follow = onFollow && episodes?.length === 0 ? onFollow : null
  const label = playing
    ? "Pause"
    : follow
      ? "Follow"
      : onFollow
        ? "Play"
        : left
          ? left.label
            ? `Resume · ${left.label} left`
            : "Resume"
          : "Latest Episode"
  return (
    <View style={{ flexShrink: 1 }}>
      <MainPill
        label={label}
        symbol={
          playing
            ? { name: "pause.fill", fallback: Pause, filled: true }
            : follow
              ? { name: "plus", fallback: Plus }
              : { name: "play.fill", fallback: Play, filled: true }
        }
        busy={follow !== null && busy}
        accessibilityLabel={`${label}, ${show.title}`}
        disabled={
          follow
            ? busy
            : !target && (onFollow !== undefined || episodes !== null)
        }
        onPress={() => {
          if (follow) follow()
          else if (target) pressEpisode(target.episode, show, status)
        }}
      />
    </View>
  )
}

/** Beside the pill: follow, or whether the new episodes of a followed show are downloaded. */
function BesidePill({ show, onFollow, busy }: Props) {
  return (
    <>
      {onFollow ? (
        <RoundButton
          symbol={{ name: "plus", fallback: Plus }}
          accessibilityLabel={`Follow ${show.title}`}
          busy={busy}
          disabled={busy}
          onPress={onFollow}
        />
      ) : isLocalFeedUrl(show.feedUrl) ? null : (
        <NewDownloads show={show} />
      )}
    </>
  )
}
