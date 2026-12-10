// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useState } from "react"
import { ActivityIndicator } from "react-native"

import { Text } from "@/components/ui/text"

import { ManualPlaylist } from "./ManualPlaylist"
import { PlaylistScreen } from "./PlaylistScreen"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { useHeldWhileLeaving } from "./hooks"
import { usePlaylist } from "./usePlaylists"

/** A playlist's page: its rules and episodes if it is smart, its own list if it is by hand. */
export function PlaylistPage({ id }: { id: string }) {
  // Set while a hand-filled playlist is being deleted: the page keeps what it shows until it
  // has slid away.
  const [leaving, setLeaving] = useState(false)
  const playlist = useHeldWhileLeaving(usePlaylist(id), leaving)
  if (playlist.data?.kind === "manual") {
    return (
      <ManualPlaylist
        playlist={playlist.data}
        leaving={leaving}
        onLeaving={setLeaving}
      />
    )
  }
  if (playlist.data) return <PlaylistScreen id={id} />
  return (
    <>
      {playlist.loading ? (
        <BelowBar>
          <ActivityIndicator className="mt-8" accessibilityLabel="Loading" />
        </BelowBar>
      ) : (
        <BelowBar>
          <Text className="text-muted-foreground px-8 py-12 text-center">
            {playlist.error ?? "This playlist isn't there."}
          </Text>
        </BelowBar>
      )}
      <ScreenBar title="Playlist" />
    </>
  )
}
