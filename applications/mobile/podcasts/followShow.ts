// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CirclePlus } from "lucide-react-native"
import { Alert } from "react-native"

import { showToast } from "@/apple-look/Toast"
import { listShowEpisodes, unsubscribe } from "@/modules/podcasts/db"
import { subscribe } from "@/modules/podcasts/dbFeeds"
import { showPlayTarget } from "@/modules/podcasts/episodeRowLook"
import { type Show } from "@/modules/podcasts/library"
import { isLocalFeedUrl } from "@/modules/podcasts/localFiles"
import { readableError } from "@/modules/podcasts/nativeError"
import { adoptFollowedPreview, player } from "@/modules/podcasts/playerInstance"

function tell(title: string, cause: unknown) {
  Alert.alert(title, readableError(cause))
}

/** Follows a show from wherever its tile stands. */
export function followFeed({
  title,
  feedUrl,
}: {
  title: string
  feedUrl: string
}) {
  subscribe(feedUrl).then(
    async (show) => {
      // An episode of it that plays now has a library twin: its place is kept there.
      await adoptFollowedPreview(show.id).catch(() => {})
      showToast({
        text: `Following ${title}`,
        symbol: { name: "plus.circle", fallback: CirclePlus },
      })
    },
    (cause: unknown) => tell(`${title} Couldn’t Be Followed`, cause),
  )
}

/** Asks first: the show's episodes go too. `gone` is called when it has left the library. */
export function confirmUnfollow(
  show: Pick<Show, "id" | "title" | "feedUrl">,
  gone?: () => void,
) {
  const own = isLocalFeedUrl(show.feedUrl)
  Alert.alert(
    own ? `Delete ${show.title}?` : `Unfollow ${show.title}?`,
    own
      ? "Every file you added is deleted from this phone. The originals in the Files app stay."
      : "The show and its episodes are removed from your library.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: own ? "Delete" : "Unfollow",
        style: "destructive",
        onPress: () => {
          unsubscribe(show.id).then(gone, (cause: unknown) =>
            tell(`${show.title} Couldn’t Be Unfollowed`, cause),
          )
        },
      },
    ],
  )
}

/** Plays the show's newest episode, or goes on with the one that was started. */
export async function playShow(show: Show) {
  try {
    const target = showPlayTarget(await listShowEpisodes(show.id))
    if (target) await player.playEpisode(target.episode, show)
  } catch (cause) {
    tell("The Show Didn’t Start", cause)
  }
}
