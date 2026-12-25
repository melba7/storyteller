// LOFI-FORK: a list beside the episode that was opened from it (see docs/POLISH-DESIGN.md, FORK.md).
import { type ListSource } from "@/modules/podcasts/listSource"

import { Bookmarks } from "./Bookmarks"
import { Downloads } from "./Downloads"
import { History } from "./History"
import { Latest } from "./Latest"
import { PlaylistPage } from "./PlaylistPage"
import { Saved } from "./Saved"
import { ShowEpisodes } from "./ShowEpisodes"
import { UpNext } from "./UpNext"

interface Props {
  source: ListSource
  /** The episode at the left. Its row is marked. */
  chosen: string
  /** Called with the episode of a tapped row. */
  onChoose: (episodeId: string) => void
}

/**
 * On the open iPhone Duo an episode's page has the list it was opened from in its right half: the
 * same rows, in the same order and at the same place as on the list's own page.
 */
export function SourceList({ source, ...beside }: Props) {
  switch (source) {
    case "latest":
      return <Latest beside={beside} />
    case "saved":
      return <Saved beside={beside} />
    case "history":
      return <History beside={beside} />
    case "downloads":
      return <Downloads beside={beside} />
    case "bookmarks":
      return <Bookmarks beside={beside} />
    case "up-next":
      return <UpNext beside={beside} />
  }
  const id = source.slice(source.indexOf(":") + 1)
  return source.startsWith("playlist:") ? (
    <PlaylistPage key={source} id={id} beside={beside} />
  ) : (
    <ShowEpisodes key={source} showId={id} {...beside} />
  )
}
