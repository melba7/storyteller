// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { oneParam } from "@/modules/podcasts/routes"
import { PublisherPage } from "@/podcasts/Publisher"

export default function PublisherScreen() {
  const params = useLocalSearchParams()
  const name = oneParam(params["name"]) ?? ""
  return <PublisherPage name={name} />
}
