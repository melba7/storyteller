// LOFI-FORK: the two speeds of a book, for the player and the reader (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { router } from "expo-router"

import { pushOnce } from "@/modules/podcasts/routes"
import { useAppSelector } from "@/store/appState"
import {
  useGetBookPreferencesQuery,
  useGetBookQuery,
  useUpdateBookPreferenceMutation,
} from "@/store/localApi"
import { type UUID } from "@/uuid"

/** What a speed is for: the player, or the narration while one reads along. */
export type SpeedUse = "listening" | "reading"

/** The range of today's speeds and the usual ones. */
export const BOOK_SPEEDS = {
  min: 0.5,
  max: 4,
  step: 0.05,
  presets: [1, 1.25, 1.5, 1.75, 2],
}

/** Opens the sheet with the speeds of a book. */
export function openBookSpeed(uuid: UUID) {
  pushOnce(router, { pathname: "/speed-menu", params: { uuid } })
}

/** Reads and sets both speeds. Without a speed of its own, reading along goes as listening does. */
export function useBookSpeed(uuid: UUID | undefined) {
  const book = uuid ? { uuid } : skipToken
  const audio = useGetBookPreferencesQuery(book).data?.audio
  const canReadAlong = !!useGetBookQuery(book).data?.readaloud
  const now = useAppSelector((state) => state.bookshelf.playbackSpeedContext)
  const [update] = useUpdateBookPreferenceMutation()

  const listening = audio?.speed ?? 1
  return {
    speeds: { listening, reading: audio?.readaloudSpeed ?? listening },
    /** The one that is heard now. */
    now,
    /** Whether the book has text to read along with, and so two speeds. */
    canReadAlong,
    setSpeed: (use: SpeedUse, speed: number) => {
      if (!uuid) return
      const changed =
        use === "listening" ? { speed } : { readaloudSpeed: speed }
      void update({
        bookUuid: uuid,
        name: "audio",
        value: { ...audio, ...changed },
      })
    },
  }
}
