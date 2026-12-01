// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { oneParam } from "@/modules/podcasts/routes"
import { PlaylistPage } from "@/podcasts/PlaylistPage"

export default function PlaylistRoute() {
  const params = useLocalSearchParams()
  const id = oneParam(params["id"]) ?? ""
  return <PlaylistPage id={id} />
}
