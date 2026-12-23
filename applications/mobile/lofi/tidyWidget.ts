// LOFI-FORK: takes out of the Home Screen widget what cannot be played on any more (see FORK.md).
//
// The widget keeps the book and the episode that played last. Since then the show may have been
// unfollowed or the book's files removed, and a tap would lead nowhere; or the episode was heard to
// its end, and a tap would start it over. This looks when the app leaves the screen, and when the
// podcast library changes while it is not on the screen: an episode may end on the locked phone.
// continueListening.ts loads this file.
import { AppState } from "react-native"

import { getBook } from "@/database/books"
import { logger } from "@/logger"
import { onLibraryChanged } from "@/modules/podcasts/changes"
import {
  type Continue,
  readContinueLink,
} from "@/modules/podcasts/continueLink"
import { getEpisode } from "@/modules/podcasts/db"
import { Podcasts } from "@/modules/podcasts/index"
import { player } from "@/modules/podcasts/playerInstance"
import { type UUID } from "@/uuid"

import { formatOnPhone } from "./formatOnPhone"

async function isOver(what: Continue): Promise<boolean> {
  if ("book" in what) {
    return formatOnPhone(await getBook(what.book as UUID), what.format) === null
  }
  const episode = await getEpisode(what.episode)
  if (!episode) return true
  const { episode: loaded, isPlaying } = player.getView()
  return episode.played && !(isPlaying && loaded?.id === episode.id)
}

async function tidy(widget: NonNullable<typeof Podcasts>) {
  try {
    for (const link of await widget.widgetLinks()) {
      const what = readContinueLink(link)
      if (what && (await isOver(what))) await widget.forgetForWidget(link)
    }
  } catch (error) {
    logger.error("The widget was not tidied")
    logger.error(error)
  }
}

if (Podcasts !== null) {
  const widget = Podcasts
  AppState.addEventListener("change", (state) => {
    if (state === "background") void tidy(widget)
  })
  onLibraryChanged(() => {
    if (AppState.currentState === "background") void tidy(widget)
  })
}
