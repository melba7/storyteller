// LOFI-FORK: the sheet with a book's sleep timer (see FORK.md).
import { useLocalSearchParams } from "expo-router"

import { SleepSheet } from "@/lofi/SleepSheet"

export default function SleepScreen() {
  const { other } = useLocalSearchParams<{ other?: string }>()
  return <SleepSheet other={other !== undefined} />
}
