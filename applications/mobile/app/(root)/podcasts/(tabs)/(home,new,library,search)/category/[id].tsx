// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { oneParam } from "@/modules/podcasts/routes"
import { CategoryChart } from "@/podcasts/CategoryChart"

export default function CategoryChartScreen() {
  const params = useLocalSearchParams()
  const id = oneParam(params["id"]) ?? ""
  return <CategoryChart id={id} />
}
