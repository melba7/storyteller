// LOFI-FORK: the podcasts section's background refresh (see FORK.md).
//
// Imported while the app starts (store/store.ts), also when iOS starts the app in the
// background, because a task has to be defined before it can run. It defines the task, asks
// iOS to run it now and then, and refreshes when the app comes to the front. iOS decides when
// the task runs (often overnight). The work is in automaticRun.ts, loaded only when needed so
// the start stays light.
import * as BackgroundTask from "expo-background-task"
import * as TaskManager from "expo-task-manager"
import { AppState } from "react-native"

import { Podcasts } from "./index"
import { screensActive, setActive } from "./screenChanges"

const TASK = "podcasts-background-refresh"
/** Minutes. iOS treats this as a hint. */
const MINIMUM_INTERVAL = 60
/** A moment after the app opens, so the screens settle first. */
const BOOKMARKS_DELAY_MS = 1500
/** Later, because reading feeds keeps the screens busy while the person starts to scroll. */
const REFRESH_DELAY_MS = 8000
/** After the first screen is up, before the person presses Play. */
const OPEN_DELAY_MS = 2500
/** After the first screen is up, before the person reaches for Books. */
const BOOKS_DELAY_MS = 3000
/** Fewer than a refresh the person asked for, for the same reason. */
const FEEDS_AT_ONCE_ON_OPEN = 2

TaskManager.defineTask(TASK, async () => {
  try {
    const { runAutomatic } = await import("./automaticRun")
    await runAutomatic()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch (cause) {
    console.warn("The podcasts background refresh failed", cause)
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

/**
 * Saves the bookmarks the headphones made while JavaScript wasn't running, and finds the words
 * said at the bookmarks that have none yet.
 */
async function importBookmarks() {
  try {
    const { importPendingBookmarks, keepBookmarkWords } =
      await import("./dbBookmarks")
    await importPendingBookmarks()
    await keepBookmarkWords()
  } catch (cause) {
    console.warn("Couldn't import the headphone bookmarks", cause)
  }
}

/**
 * Opens the download of the episode that the mini player shows, so Play does not wait until its
 * file is read. Nothing for an episode that is loaded already or has no download.
 */
async function openLastAhead() {
  try {
    const { player } = await import("./playerInstance")
    const { episode, loaded } = player.getView()
    if (episode && !loaded) await Podcasts?.openAhead(episode.id)
  } catch (cause) {
    console.warn("Couldn't open the last episode ahead", cause)
  }
}

let booksRead = false

/**
 * Reads Books' list before Books is opened, so it is there at the first tap. The request is
 * never let go of, so the list stays in the store. The store is loaded here and not at the
 * top, because the store imports this file.
 */
async function readBooksAhead() {
  if (booksRead) return
  booksRead = true
  try {
    const { store } = await import("@/store/store")
    const { localApi } = await import("@/store/localApi")
    void store.dispatch(localApi.endpoints.listBooks.initiate())
  } catch (cause) {
    booksRead = false
    console.warn("Couldn't read the books ahead", cause)
  }
}

async function refreshInForeground() {
  try {
    const { runIfDue } = await import("./automaticRun")
    await runIfDue({ feedsAtOnce: FEEDS_AT_ONCE_ON_OPEN })
  } catch (cause) {
    console.warn("The podcasts refresh failed", cause)
  }
}

if (Podcasts !== null) {
  // Not when iOS starts the app in the background for a task.
  if (AppState.currentState !== "background") {
    // The last played episode is loaded now, so the mini player is in the tab bar from the
    // first frame. It is safe to ask twice: the mini player asks again when it opens. It comes
    // first, because the library's file answers one read after the other.
    import("./playerInstance")
      .then(({ player }) => player.restoreLast())
      .catch((cause: unknown) =>
        console.warn("Couldn't restore the last episode", cause),
      )
    // The first screen's shows and episodes are read now, while the app is still starting.
    import("./warmUp")
      .then(({ warmUp }) => warmUp())
      .catch((cause: unknown) => console.warn("Couldn't read ahead", cause))
    // The skip button's seconds are read now, so it never shows the default ones first.
    import("./playbackSettingsStore")
      .then(({ getPlaybackSettings }) => getPlaybackSettings())
      .catch((cause: unknown) =>
        console.warn("Couldn't read the playback settings ahead", cause),
      )
  }

  BackgroundTask.registerTaskAsync(TASK, {
    minimumInterval: MINIMUM_INTERVAL,
  }).catch((cause: unknown) => {
    console.warn("Couldn't register the podcasts background task", cause)
  })

  // A bookmark made with the headphones while the app is open is saved at once.
  Podcasts.addListener("onBookmarksPending", () => {
    void importBookmarks()
  })
  // The words of a bookmark made before its transcript was there.
  Podcasts.addListener("onTranscriptChange", ({ state }) => {
    if (state === "done") void importBookmarks()
  })

  // The open screens read again after a library change only while the app is in front.
  setActive(screensActive(AppState.currentState))
  // Quick trips out of the app cancel the waiting runs, so they never pile up.
  let waiting: ReturnType<typeof setTimeout>[] = []
  const later = () => {
    waiting.forEach(clearTimeout)
    waiting = [
      setTimeout(importBookmarks, BOOKMARKS_DELAY_MS),
      setTimeout(openLastAhead, OPEN_DELAY_MS),
      setTimeout(readBooksAhead, BOOKS_DELAY_MS),
      setTimeout(refreshInForeground, REFRESH_DELAY_MS),
    ]
  }
  if (AppState.currentState === "active") later()
  AppState.addEventListener("change", (state) => {
    setActive(screensActive(state))
    if (state === "active") later()
    else {
      waiting.forEach(clearTimeout)
      waiting = []
    }
  })
}
