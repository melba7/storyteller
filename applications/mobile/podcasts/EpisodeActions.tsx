// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import {
  Bookmark,
  CircleAlert,
  CircleArrowDown,
  ListCheck,
  ListPlus,
  Pause,
  Play,
  Square,
} from "lucide-react-native"
import { View } from "react-native"

import { MainPill, RoundButton } from "@/apple-look/Buttons"
import { BUTTON } from "@/apple-look/look"
import { Menu } from "@/components/ui/menu"
import { downloadLook } from "@/modules/podcasts/downloads"
import { episodePill } from "@/modules/podcasts/episodePage"
import { Podcasts } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { isPreviewId } from "@/modules/podcasts/preview"

import { useEpisodeMenu } from "./EpisodeMenu"
import { pressEpisode, useEpisodeStatus } from "./PlayButton"
import { useBigWords } from "./useBigWords"
import { pressDownload, useDownload } from "./useDownloads"
import { useEpisodeSpeed } from "./useListenSpeed"
import { useQueued } from "./useUpNext"

/** A ring while it loads, with a square to stop it; a filled arrow when it is on the phone. */
function DownloadCircle({ episode }: { episode: StoredEpisode }) {
  const look = downloadLook(useDownload(episode.id), episode.title)
  const loading = look.icon === "progress"
  return (
    <RoundButton
      symbol={
        loading
          ? { name: "stop.fill", fallback: Square, filled: true }
          : look.icon === "failed"
            ? { name: "exclamationmark.circle", fallback: CircleAlert }
            : look.icon === "done"
              ? { name: "arrow.down.circle.fill", fallback: CircleArrowDown }
              : { name: "arrow.down", fallback: CircleArrowDown }
      }
      busy={look.icon === "waiting" || (loading && look.fraction === null)}
      progress={loading ? look.fraction : null}
      on={look.icon === "done"}
      accessibilityLabel={look.label}
      onPress={() => pressDownload(look.action, episode)}
    />
  )
}

/** Play Next, Play Last and, for one that waits there already, Remove from Up Next. */
function UpNextCircle({
  episode,
  onSelect,
}: {
  episode: StoredEpisode
  onSelect: (id: string) => void
}) {
  // Where it waits, such as "3rd in Up Next", or nothing.
  const place = useQueued(episode.id)
  const queued = place !== ""
  return (
    <Menu
      actions={[
        { id: "next", title: "Play Next", onPress: () => onSelect("next") },
        { id: "last", title: "Play Last", onPress: () => onSelect("last") },
        ...(queued
          ? [
              {
                id: "remove",
                title: "Remove from Up Next",
                attributes: { destructive: true },
                onPress: () => onSelect("remove-queued"),
              },
            ]
          : []),
      ]}
    >
      <RoundButton
        symbol={
          queued
            ? { name: "text.badge.checkmark", fallback: ListCheck }
            : { name: "text.badge.plus", fallback: ListPlus }
        }
        on={queued}
        accessibilityLabel={[`Up Next options for ${episode.title}`, place]
          .filter((part) => part !== "")
          .join(". ")}
      />
    </Menu>
  )
}

/**
 * The purple pill with the length or the time left, and round buttons for the download, for keeping
 * the episode and for Up Next. They stand in one row: long words ("2h 41m left") get a little smaller
 * before the last button would fall into a second one. Sharing and everything else is in the bar.
 */
export function EpisodeActions({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const status = useEpisodeStatus(episode.id)
  const speed = useEpisodeSpeed(episode, show)
  const bigWords = useBigWords()
  // Its entries say in a short line at the bottom what they did.
  const { select } = useEpisodeMenu(episode, show)
  const playing = status !== "idle"
  const pill = episodePill(episode, playing, speed)
  const saved = episode.starredAt !== null
  return (
    <View
      className={`flex-row items-center ${bigWords ? "flex-wrap" : ""}`}
      style={{ gap: BUTTON.between }}
    >
      <View style={{ flexShrink: 1 }}>
        <MainPill
          snug
          label={pill.label}
          symbol={
            playing
              ? { name: "pause.fill", fallback: Pause, filled: true }
              : { name: "play.fill", fallback: Play, filled: true }
          }
          busy={status === "buffering"}
          accessibilityLabel={pill.spoken}
          onPress={() => pressEpisode(episode, show, status)}
        />
      </View>
      {Podcasts === null || isLocalEpisodeId(episode.id) ? null : (
        <DownloadCircle episode={episode} />
      )}
      {isPreviewId(episode.id) ? null : (
        <RoundButton
          symbol={{
            name: saved ? "bookmark.fill" : "bookmark",
            fallback: Bookmark,
            filled: saved,
          }}
          on={saved}
          accessibilityLabel={`${saved ? "Unsave" : "Save"} ${episode.title}`}
          onPress={() => select("save")}
        />
      )}
      {Podcasts === null ? null : (
        <UpNextCircle episode={episode} onSelect={select} />
      )}
    </View>
  )
}
