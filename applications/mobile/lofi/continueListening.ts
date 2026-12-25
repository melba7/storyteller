// LOFI-FORK: plays on what the Home Screen widget shows (see FORK.md).
//
// A tap on the widget opens the app with a link (modules/podcasts/continueLink.ts). The app shows
// the player of the book or the episode and plays it from its place. What plays already goes on.
import { router } from "expo-router"
import { useEffect } from "react"

import { toTheTabs } from "@/apple-look/goToSection"
import { showSection } from "@/apple-look/section"
import { getBook } from "@/database/books"
import { logger } from "@/logger"
import { type Continue } from "@/modules/podcasts/continueLink"
import { getEpisode, getShow } from "@/modules/podcasts/db"
import { Podcasts } from "@/modules/podcasts/index"
import { tabsAreInFront } from "@/modules/podcasts/lastTab"
import { takeContinue } from "@/modules/podcasts/launchSection"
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

import { bookPlayerIsUp } from "./bookPlayerPage"
import { formatOnPhone } from "./formatOnPhone"
import { bookIsOpen, playOnceOpen } from "./playOnceOpen"
import "./tidyWidget"

/** A player is lost when it opens while another sheet still slides away. */
async function afterTheLastSheet() {
  await Podcasts?.sheetsGone()
}

async function playBook(bookUuid: UUID, asked: "readaloud" | "audiobook") {
  const state = store.getState()
  const isOpen =
    getCurrentlyPlayingBookUuid(state) === bookUuid &&
    getCurrentlyPlayingFormat(state) === asked &&
    !getIsAudioLoading(state) &&
    getTracks(state).length > 0
  // The files may have changed since the widget was told. A library that can't be read is told
  // about on the player's page.
  const book = isOpen ? null : await getBook(bookUuid).catch(() => null)
  const format = formatOnPhone(book, asked) ?? asked
  // The player's page opens the book when it is not open yet.
  if (!isOpen || !getIsPlaying(state)) playOnceOpen({ bookUuid, format })
  // Its player opens over its own reader, or else over the tabs, with Books in them: not over
  // another book's reader, and not behind a sheet that is open in the tabs.
  const goesHome = !isOpen || tabsAreInFront()
  if (goesHome) {
    toTheTabs(router, "books")
    await afterTheLastSheet()
  }
  const page = {
    pathname: "/listen/[uuid]",
    params: { uuid: bookUuid, format },
  } as const
  // Under its speed sheet or its chapters the player got a second one on top.
  if (!goesHome && bookPlayerIsUp()) router.dismissTo(page)
  else router.navigate(page)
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
    void playBook(what.book as UUID, what.format)
    return
  }
  showTheEpisode(what.episode).catch((error: unknown) => {
    logger.error("The widget's episode did not start to play")
    logger.error(error)
  })
}

async function showTheEpisode(id: string) {
  if (tabsAreInFront()) showSection("podcasts")
  else {
    // The player opens over the tabs, not over a book's reader.
    toTheTabs(router, "podcasts")
    await afterTheLastSheet()
  }
  await playEpisode(id)
}

/** What the widget asked for at the start is gone on to by the page that opens for it. */
export function useContinue() {
  useEffect(() => {
    const what = takeContinue()
    if (!what) return
    void afterTheLastSheet().then(() => {
      continueListening(what)
    })
  }, [])
}
