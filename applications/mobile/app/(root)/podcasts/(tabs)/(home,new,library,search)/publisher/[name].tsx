// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { oneParam } from "@/modules/podcasts/routes"
import { PublisherPage } from "@/podcasts/Publisher"

export default function PodcastPublisherScreen() {
  const params = useLocalSearchParams()
  return <PublisherPage name={oneParam(params["name"]) ?? ""} />
}
