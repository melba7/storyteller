// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { oneParam } from "@/modules/podcasts/routes"
import { PodcastShow } from "@/podcasts/PodcastShow"

export default function PodcastShowScreen() {
  const params = useLocalSearchParams()
  const id = oneParam(params["id"]) ?? ""
  return <PodcastShow id={id} />
}
