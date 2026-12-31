// LOFI-FORK: the atmosphere sounds of the book on screen, for the player and the reader (see
// FORK.md).
import AsyncStorage from "@react-native-async-storage/async-storage"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useEffect } from "react"

import { logger } from "@/logger"
import { restoreLeftoverPlace } from "@/modules/lofi-score/soundCheckRunner"
import { pushOnce } from "@/modules/podcasts/routes"
import { Storyteller } from "@/modules/readium"
import { useAppSelector } from "@/store/appState"
import {
  getCurrentTrack,
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
} from "@/store/selectors/bookshelfSelectors"

import { readerHidden, readerShown } from "./readerFollow"
import { useBookScore } from "./useBookScore"
import { useLofiAtmosphere } from "./useLofiAtmosphere"

/** Opens the sheet with the sounds' switch and volume. */
export function openSounds() {
  pushOnce(router, "/sounds")
}

/**
 * Call it once on the page of a book: `mode` is "text" in the reader and "audio" in the player. It
 * brings the book's score from the server, lets the sounds follow the pages while the reader is
 * open, and puts the narration back after a sound check that the app was closed in the middle of.
 *
 * It answers with what a button for the sounds needs. `offered` is false for books without text to
 * follow, and where the app has no sounds.
 */
export function useBookSounds(mode: "audio" | "text") {
  const playing = useAppSelector(getCurrentlyPlayingBookUuid)
  const format = useAppSelector(getCurrentlyPlayingFormat) ?? "readaloud"
  // Only the text says where the sounds belong.
  const follows = format === "readaloud"
  const bookUuid = follows ? playing : null
  // A phone that is locked right after Play still finds out that the book needs its score.
  const { available, status, refresh } = useLofiAtmosphere(
    follows ? 15000 : null,
    true,
  )

  // The sheet changed the switch behind this page's back.
  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  // A book without a score asks the server for one (the Mac puts each score inside the book on the
  // server), so it arrives with the book.
  useBookScore(follows ? status : null, refresh)

  // The sounds that follow the pages wait for the first page turn after the book opens, and stop
  // when the book closes.
  useEffect(() => {
    if (mode !== "text" || !bookUuid) return
    readerShown(bookUuid)
    return () => {
      readerHidden()
    }
  }, [mode, bookUuid])

  // Before the listener plays on from one of the check's stops. The player takes no place while the
  // book's audio is still loading, and by the next page the listener may have gone on for hours.
  const loaded = useAppSelector(getCurrentTrack)?.bookUuid
  useEffect(() => {
    if (!bookUuid || loaded !== bookUuid) return
    restoreLeftoverPlace(Storyteller, AsyncStorage, bookUuid).catch(
      (error: unknown) => {
        logger.error(`Lofi sound check, restoring: ${String(error)}`)
      },
    )
  }, [bookUuid, loaded])

  const on = status?.atmosphere.enabled ?? true
  return {
    offered: available && follows,
    on,
    label: on ? "Atmosphere sounds, on" : "Atmosphere sounds, off",
    open: openSounds,
  }
}
