// LOFI-FORK: goes on with a book or an episode, from its place (see FORK.md).
//
// A page of the app asks for a book, and its player opens over that page. A tap on the Home Screen
// widget opens the app with a link (modules/podcasts/continueLink.ts), and the player opens over the
// tabs. What plays already goes on.
import { router } from "expo-router"
import { useEffect } from "react"

import { toTheTabs } from "@/apple-look/goToSection"
import { showSection } from "@/apple-look/section"
import { getBook } from "@/database/books"
import { logger } from "@/logger"
import {
  type Continue,
  type ContinueBook,
} from "@/modules/podcasts/continueLink"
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

type FromWhere = "app" | "widget"

async function playBook(
  { book: uuid, format: asked }: ContinueBook,
  from: FromWhere,
) {
  const bookUuid = uuid as UUID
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
  // From the app its player opens over the page one is on, and closing it leads back there. From
  // the widget it opens over its own reader, or else over the tabs, with Books in them: not over
  // another book's reader, and not behind a sheet that is open in the tabs.
  const goesHome = from === "widget" && (!isOpen || tabsAreInFront())
  if (goesHome) toTheTabs(router, "books")
  if (goesHome || from === "app") await afterTheLastSheet()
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

/** Plays a book on in its player, over the page one is on. */
export function continueListening(book: ContinueBook) {
  void playBook(book, "app")
}

/** Plays on what the widget shows, wherever one is in the app. */
export function continueFromWidget(what: Continue) {
  if ("book" in what) {
    void playBook(what, "widget")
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
      continueFromWidget(what)
    })
  }, [])
}
