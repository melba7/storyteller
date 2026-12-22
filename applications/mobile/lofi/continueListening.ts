// LOFI-FORK: plays on what the Home Screen widget shows (see FORK.md).
//
// A tap on the widget opens the app with a link (modules/podcasts/continueLink.ts). The app shows
// the player of the book or the episode and plays it from its place. What plays already goes on.
import { router } from "expo-router"
import { useEffect } from "react"

import { logger } from "@/logger"
import { type Continue } from "@/modules/podcasts/continueLink"
import { getEpisode, getShow } from "@/modules/podcasts/db"
import { Podcasts } from "@/modules/podcasts/index"
import {
  launchToContinue,
  takeContinue,
} from "@/modules/podcasts/launchSection"
import { openPlayer, playerIsUp } from "@/modules/podcasts/playerGate"
import { player } from "@/modules/podcasts/playerInstance"
import {
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
  getIsAudioLoading,
  getIsPlaying,
  getTracks,
} from "@/store/selectors/bookshelfSelectors"
import { store } from "@/store/store"
import { type UUID } from "@/uuid"

import { bookIsOpen, playOnceOpen } from "./playOnceOpen"

/** Whether Podcasts is open, so its player has the tabs to open over. */
let podcastsAreOpen = false

function playBook(bookUuid: UUID, format: "readaloud" | "audiobook") {
  const state = store.getState()
  const isOpen =
    getCurrentlyPlayingBookUuid(state) === bookUuid &&
    getCurrentlyPlayingFormat(state) === format &&
    !getIsAudioLoading(state) &&
    getTracks(state).length > 0
  // The player's page opens the book when it is not open yet.
  if (!isOpen || !getIsPlaying(state)) playOnceOpen({ bookUuid, format })
  // Its player opens over its own reader, or else over Books home: not over another book's reader,
  // and not behind a sheet that is open in Podcasts.
  if (podcastsAreOpen || !isOpen) router.dismissTo("/")
  router.navigate({
    pathname: "/listen/[uuid]",
    params: { uuid: bookUuid, format },
  })
  if (isOpen) bookIsOpen({ bookUuid, format })
}

async function playEpisode(id: string) {
  const episode = await getEpisode(id)
  // Its show was unfollowed since: the app stays where it is.
  if (!episode) return
  const show = await getShow(episode.showId)
  if (!playerIsUp()) openPlayer(router)
  await player.playEpisode(episode, show)
}

export function continueListening(what: Continue) {
  if ("book" in what) {
    playBook(what.book as UUID, what.format)
    return
  }
  if (!podcastsAreOpen) {
    // Podcasts opens first, right on Books home as ever, and goes on from there (useContinue).
    router.dismissTo("/")
    router.navigate(launchToContinue(what))
    return
  }
  playEpisode(what.episode).catch((error: unknown) => {
    logger.error("The widget's episode did not start to play")
    logger.error(error)
  })
}

async function afterTheLastSheet(what: Continue) {
  // The player of Podcasts is lost when it opens while a sheet of Books still slides away.
  await Podcasts?.sheetsGone()
  continueListening(what)
}

/** What the widget asked for is gone on to by the page that opens for it: Books home or Podcasts. */
export function useContinue(page: "books" | "podcasts") {
  useEffect(() => {
    if (page === "podcasts") podcastsAreOpen = true
    const what = takeContinue(page)
    if (what) void afterTheLastSheet(what)
    return () => {
      if (page === "podcasts") podcastsAreOpen = false
    }
  }, [page])
}
