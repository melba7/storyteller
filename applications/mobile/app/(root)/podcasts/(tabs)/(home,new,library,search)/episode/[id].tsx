// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { listSource } from "@/modules/podcasts/listSource"
import { oneParam } from "@/modules/podcasts/routes"
import { PodcastEpisode } from "@/podcasts/PodcastEpisode"

export default function PodcastEpisodeScreen() {
  const params = useLocalSearchParams()
  const id = oneParam(params["id"]) ?? ""
  return <PodcastEpisode id={id} from={listSource(oneParam(params["from"]))} />
}
