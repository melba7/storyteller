// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { ListStart } from "lucide-react-native"
import { Alert } from "react-native"

import { showToast } from "@/apple-look/toastStore"
import { fullEpisode } from "@/modules/podcasts/db"
import {
  type PlaylistEntry,
  playAllPlan,
  runPlayAll,
} from "@/modules/podcasts/manualPlaylist"
import { readableError } from "@/modules/podcasts/nativeError"
import { player } from "@/modules/podcasts/playerInstance"
import {
  listUpNext,
  queueEpisode,
  removeManyFromUpNext,
} from "@/modules/podcasts/upNextNative"

/**
 * Plays the first episode of a list and puts the ones after it in Up Next, in order, over what is
 * queued already. The short line says how many came, and takes them out again.
 */
export async function playAll(entries: readonly PlaylistEntry[]) {
  const plan = playAllPlan(entries.map((entry) => entry.episode.id))
  const byId = new Map(entries.map((entry) => [entry.episode.id, entry]))
  try {
    const queued = new Set((await listUpNext()).map(({ id }) => id))
    // The first plays before the rest are queued: starting it queues what was playing, and
    // the rest must land ahead of that.
    await runPlayAll(plan, {
      play: async (id) => {
        const entry = byId.get(id)
        if (entry) await player.playEpisode(entry.episode, entry.show)
      },
      queue: async (id, place) => {
        const entry = byId.get(id)
        if (!entry) return
        await queueEpisode(await fullEpisode(entry.episode), entry.show, place)
      },
    })
    const added = plan.queue.flatMap(({ id }) => (queued.has(id) ? [] : [id]))
    if (added.length === 0) return
    showToast({
      text: `${added.length} ${added.length === 1 ? "Episode" : "Episodes"} Added to Up Next`,
      symbol: {
        name: "text.line.first.and.arrowtriangle.forward",
        fallback: ListStart,
      },
      upNext: true,
      undo: () => {
        removeManyFromUpNext(added).catch((cause: unknown) => {
          Alert.alert("The Episodes Couldn’t Be Removed", readableError(cause))
        })
      },
    })
  } catch (cause) {
    Alert.alert("The Playlist Didn’t Start", readableError(cause))
  }
}
