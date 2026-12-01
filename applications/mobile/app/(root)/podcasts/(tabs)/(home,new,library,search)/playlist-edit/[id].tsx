// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { oneParam } from "@/modules/podcasts/routes"
import { PlaylistEditor } from "@/podcasts/PlaylistEditor"

export default function PlaylistEditRoute() {
  const params = useLocalSearchParams()
  const id = oneParam(params["id"]) ?? ""
  return <PlaylistEditor id={id} />
}
