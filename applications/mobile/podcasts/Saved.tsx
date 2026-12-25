// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Bookmark } from "lucide-react-native"

import { EpisodeListScreen } from "./EpisodeListScreen"
import { type Beside } from "./ListPage"
import { useStarred } from "./useEpisodeLists"

/** Library's Saved: the episodes you saved (starred), the one saved last first. */
export function Saved({ beside }: { beside?: Beside }) {
  return (
    <EpisodeListScreen
      source="saved"
      title="Saved"
      episodes={useStarred()}
      beside={beside}
      empty={{
        icon: Bookmark,
        title: "Nothing saved yet",
        body: "Open an episode's menu and choose Save to keep it here.",
      }}
    />
  )
}
