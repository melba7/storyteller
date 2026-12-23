// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import { ListMusic } from "lucide-react-native"

import { EmptyState } from "./EmptyState"

/** What a playlist's page shows when the playlist is gone, or `error` kept it from being read. */
export function PlaylistMissing({
  error,
  title = "Couldn't open the playlist",
}: {
  error: string | null | undefined
  /** The title over the error. */
  title?: string
}) {
  const router = useRouter()
  const action = { label: "Go back", onPress: () => router.back() }
  return error ? (
    <EmptyState
      icon={ListMusic}
      tone="error"
      title={title}
      body={error}
      action={action}
    />
  ) : (
    <EmptyState
      icon={ListMusic}
      title="This playlist isn't there"
      body="It may have been deleted."
      action={action}
    />
  )
}
