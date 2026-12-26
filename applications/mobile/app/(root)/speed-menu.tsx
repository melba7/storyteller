import { useGlobalSearchParams } from "expo-router"

import { SpeedSheet } from "@/lofi/SpeedSheet"
import { type UUID } from "@/uuid"

type SpeedMenuParams = {
  uuid?: UUID
}

export default function SpeedMenuScreen() {
  const { uuid } = useGlobalSearchParams<SpeedMenuParams>()
  return <SpeedSheet uuid={uuid} />
}
