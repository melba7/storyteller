// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import { Clock } from "lucide-react-native"

import { SEARCH_HREF } from "@/modules/podcasts/routes"

import { EpisodeListScreen } from "./EpisodeListScreen"
import { type Beside } from "./ListPage"
import { useLatest } from "./useEpisodeLists"

/** Library's Latest Episodes: the newest episodes of the shows you follow, not archived. */
export function Latest({ beside }: { beside?: Beside }) {
  const router = useRouter()
  return (
    <EpisodeListScreen
      source="latest"
      title="Latest Episodes"
      episodes={useLatest()}
      beside={beside}
      empty={{
        icon: Clock,
        title: "No Episodes Yet",
        body: "The newest episodes of the shows you follow appear here.",
        action: {
          label: "Find a Show",
          onPress: () => router.navigate(SEARCH_HREF),
        },
      }}
    />
  )
}
