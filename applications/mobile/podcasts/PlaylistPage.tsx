// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useState } from "react"

import { type Beside, ListPage } from "./ListPage"
import { ListState } from "./ListState"
import { ManualPlaylist } from "./ManualPlaylist"
import { PlaylistMissing } from "./PlaylistMissing"
import { PlaylistScreen } from "./PlaylistScreen"
import { RowsSkeleton } from "./RowsSkeleton"
import { useHeldWhileLeaving } from "./hooks"
import { usePagePlaylist } from "./usePlaylists"

/** A playlist's page: its rules and episodes if it is smart, its own list if it is by hand. */
export function PlaylistPage({ id, beside }: { id: string; beside?: Beside }) {
  // Set while a hand-filled playlist is being deleted: the page keeps what it shows until it
  // has slid away.
  const [leaving, setLeaving] = useState(false)
  const playlist = useHeldWhileLeaving(usePagePlaylist(id), leaving)
  if (playlist.data?.kind === "manual") {
    return (
      <ManualPlaylist
        playlist={playlist.data}
        leaving={leaving}
        onLeaving={setLeaving}
        beside={beside}
      />
    )
  }
  if (playlist.data) {
    return <PlaylistScreen playlist={playlist.data} beside={beside} />
  }
  const waiting = (
    <ListState title="Playlist">
      {playlist.loading ? (
        <RowsSkeleton episodes />
      ) : (
        <PlaylistMissing error={playlist.error} />
      )}
    </ListState>
  )
  if (beside) return waiting
  return (
    <ListPage source={`playlist:${id}`} title="Playlist">
      {waiting}
    </ListPage>
  )
}
