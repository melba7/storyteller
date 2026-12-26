// LOFI-FORK: the sheet with a book's speed (see FORK.md).
import { useState } from "react"

import { HalfSheet } from "@/apple-look/player/HalfSheet"
import { SpeedPanel } from "@/apple-look/player/SpeedPanel"
import { type UUID } from "@/uuid"

import { BOOK_SPEEDS, type SpeedUse, useBookSpeed } from "./useBookSpeed"

const USES = [
  { id: "listening", label: "Listening" },
  { id: "reading", label: "Reading Along" },
] as const

/** One speed for listening and, for a book with text, one for reading along with the narration. */
export function SpeedSheet({ uuid }: { uuid: UUID | undefined }) {
  const { speeds, now, canReadAlong, setSpeed } = useBookSpeed(uuid)
  const [picked, setPicked] = useState<SpeedUse>(now)
  const use = canReadAlong ? picked : "listening"
  return (
    <HalfSheet title="Speed">
      <SpeedPanel
        {...BOOK_SPEEDS}
        value={speeds[use]}
        onChange={(speed) => setSpeed(use, speed)}
        tabs={
          canReadAlong
            ? { items: USES, chosen: use, onChoose: setPicked }
            : undefined
        }
      />
    </HalfSheet>
  )
}
