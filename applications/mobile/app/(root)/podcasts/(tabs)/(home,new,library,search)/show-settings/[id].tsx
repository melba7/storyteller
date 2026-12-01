// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { oneParam } from "@/modules/podcasts/routes"
import { ShowSettingsScreen } from "@/podcasts/ShowSettingsScreen"

export default function ShowSettingsRoute() {
  const params = useLocalSearchParams()
  const id = oneParam(params["id"]) ?? ""
  return <ShowSettingsScreen id={id} />
}
