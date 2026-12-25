// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { listShowEpisodes } from "@/modules/podcasts/db"
import { readAhead } from "@/modules/podcasts/libraryQuery"
import { type PodcastHref, type previewHref } from "@/modules/podcasts/routes"
import { getSnapshot } from "@/modules/podcasts/screenChanges"

import { whileHeld } from "./whileHeld"

/**
 * For the tile of a show: its episodes are read while the finger is still on it, so its page opens
 * with them and not with loading shapes. Only from the phone's own library, never from a feed.
 */
export function showAhead(href: PodcastHref | ReturnType<typeof previewHref>) {
  const id = "id" in href.params ? href.params.id : undefined
  if (id === undefined || !href.pathname.endsWith("/show/[id]")) return {}
  return whileHeld(() =>
    readAhead(`episodes:${id}`, getSnapshot(), () => listShowEpisodes(id)),
  )
}
