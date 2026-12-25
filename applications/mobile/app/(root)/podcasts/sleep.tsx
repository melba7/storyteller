// LOFI-FORK: the podcasts section's screen (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { SleepTimerSheet } from "@/podcasts/SleepTimerSheet"

/** A sheet over the player. iOS makes it as high as what is in it (see _layout.tsx). */
export default function PodcastSleepScreen() {
  const { other } = useLocalSearchParams<{ other?: string }>()
  return <SleepTimerSheet other={other !== undefined} />
}
