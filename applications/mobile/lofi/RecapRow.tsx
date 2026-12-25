// LOFI-FORK: the way to "Previously" from the contents sheet (see FORK.md).
import { router } from "expo-router"
import { useEffect, useState } from "react"

import { RowChevron } from "@/apple-look/GroupedList"
import { SheetRow } from "@/apple-look/reader/SheetRow"
import { Podcasts } from "@/modules/podcasts/index"
import { type UUID } from "@/uuid"

/** Shown over the chapters of a book with words, on an iPhone whose own model can tell a recap. */
export function RecapRow({
  bookUuid,
  format,
  mode,
}: {
  bookUuid: UUID | undefined
  format: "readaloud" | "ebook" | "audiobook" | undefined
  mode: "text" | "audio" | undefined
}) {
  const [able, setAble] = useState(false)

  useEffect(() => {
    let gone = false
    Podcasts?.recapUnavailable().then(
      (why) => {
        if (!gone) setAble(why === null)
      },
      () => {},
    )
    return () => {
      gone = true
    }
  }, [])

  if (!able || !bookUuid || !format || format === "audiobook") return null

  return (
    <SheetRow
      title="Previously"
      line="A short recap up to your place"
      right={<RowChevron />}
      onPress={() => {
        router.navigate({
          pathname: "/navigation-menu/previously",
          params: { uuid: bookUuid, format, ...(mode ? { mode } : {}) },
        })
      }}
    />
  )
}
