// LOFI-FORK: offering "Previously" after some days away (see FORK.md).
import { router } from "expo-router"
import { useEffect, useState } from "react"
import { Alert } from "react-native"

import { type BookWithRelations } from "@/database/books"
import { Podcasts } from "@/modules/podcasts/index"
import { Storyteller } from "@/modules/readium"
import { type UUID } from "@/uuid"

import { daysAway } from "./recap"

/** Before this part of a book there is too little to retell. */
const START = 0.01

/** The last place before the page opened. */
type Stay = { uuid: UUID; since: number | undefined; part: number }

/** The stays that were already asked about, so a book asks once when it is opened twice. */
const asked = new Set<string>()

/** Asks once whether a recap is wanted, when a book is open (`ready`) after some days away. */
export function useRecapOffer(
  book: BookWithRelations | null | undefined,
  format: "readaloud" | "ebook" | "audiobook",
  mode: "text" | "audio",
  ready: boolean,
) {
  // Kept from before the book is open: loading it writes its place again, with the time of now.
  const [stay, setStay] = useState<Stay | null>(null)
  if (book && book.uuid !== stay?.uuid) {
    setStay({
      uuid: book.uuid,
      since: book.position?.timestamp,
      part: book.position?.locator.locations?.totalProgression ?? 0,
    })
  }

  useEffect(() => {
    if (!ready || !stay || format === "audiobook" || stay.part < START) return
    const { uuid, since } = stay
    const days = daysAway(since, Date.now())
    const key = `${uuid} ${since}`
    if (days === null || asked.has(key)) return
    asked.add(key)
    Podcasts?.recapUnavailable().then(
      (why) => {
        if (why !== null) return
        Alert.alert(
          "Previously",
          `You were last here ${days} days ago. Would you like a short recap of what happened up to your place?`,
          [
            { text: "Not Now", style: "cancel" },
            {
              text: "Recap",
              onPress: () => {
                // The Home Screen widget has the book play as soon as it is open.
                Storyteller.pause().catch(() => {})
                router.push({
                  pathname: "/navigation-menu/previously",
                  params: { uuid, format, mode },
                })
              },
            },
          ],
        )
      },
      () => {},
    )
  }, [ready, stay, format, mode])
}
