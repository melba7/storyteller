import { useGlobalSearchParams } from "expo-router"
import { useState } from "react"

import { HalfSheet } from "@/apple-look/player/HalfSheet"
import { MoreReading, ReadingPanel } from "@/apple-look/reader/ReadingPanel"
import { type UUID } from "@/uuid"

type ReadingSettingsParams = {
  uuid?: UUID
}

/** The second page is long. So much of the window leaves the first lines of the book in sight. */
const LONG_PAGE = 0.56

export default function ReadingSettingsScreen() {
  const { uuid } = useGlobalSearchParams<ReadingSettingsParams>()
  const [more, setMore] = useState(false)

  return more ? (
    <HalfSheet
      key="more"
      title="More"
      highest={LONG_PAGE}
      onBack={() => setMore(false)}
    >
      <MoreReading bookUuid={uuid} />
    </HalfSheet>
  ) : (
    <HalfSheet key="settings" title="Reading Settings">
      <ReadingPanel bookUuid={uuid} onMore={() => setMore(true)} />
    </HalfSheet>
  )
}
