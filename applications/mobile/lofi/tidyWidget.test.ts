// LOFI-FORK: tests for what leaves the Home Screen widget (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { continueLink } from "@/modules/podcasts/continueLink"

type Saved = { played: boolean }

const phone = vi.hoisted(() => ({
  shown: [] as string[],
  books: {} as Record<string, Record<string, { downloadStatus: string }>>,
  episodes: {} as Record<string, Saved>,
  playing: null as string | null,
  appState: "active",
  appChanged: (_state: string) => {},
  libraryChanged: () => {},
}))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
vi.mock("react-native", () => ({
  AppState: {
    get currentState() {
      return phone.appState
    },
    addEventListener: (_event: string, listener: (state: string) => void) => {
      phone.appChanged = listener
    },
  },
}))
vi.mock("@/database/books", () => ({
  getBook: (uuid: string) =>
    Promise.resolve(phone.books[uuid] ? { uuid, ...phone.books[uuid] } : null),
}))
vi.mock("@/modules/podcasts/db", () => ({
  getEpisode: (id: string) =>
    Promise.resolve(phone.episodes[id] ? { id, ...phone.episodes[id] } : null),
}))
vi.mock("@/modules/podcasts/changes", () => ({
  onLibraryChanged: (listener: () => void) => {
    phone.libraryChanged = listener
  },
}))
vi.mock("@/modules/podcasts/playerInstance", () => ({
  player: {
    getView: () => ({
      episode: phone.playing === null ? null : { id: phone.playing },
      isPlaying: phone.playing !== null,
    }),
  },
}))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: {
    widgetLinks: () => Promise.resolve([...phone.shown]),
    forgetForWidget: (link: string) => {
      phone.shown = phone.shown.filter((shown) => shown !== link)
      return Promise.resolve()
    },
  },
}))

import "./tidyWidget"

const book = continueLink({ book: "lamp", format: "readaloud" })
const episode = continueLink({ episode: "7" })

/** The app goes to this state, and what it does then is done. */
async function goTo(state: string) {
  phone.appState = state
  phone.appChanged(state)
  await new Promise((resolve) => setTimeout(resolve, 0))
}

beforeEach(async () => {
  await goTo("active")
  phone.shown = [book, episode]
  phone.books = { lamp: { readaloud: { downloadStatus: "DOWNLOADED" } } }
  phone.episodes = { "7": { played: false } }
  phone.playing = null
})

describe("the widget when the app leaves the screen", () => {
  it("keeps a book that is on the phone and an episode that is not heard yet", async () => {
    await goTo("background")
    expect(phone.shown).toEqual([book, episode])
  })

  it("loses an episode whose show was unfollowed", async () => {
    phone.episodes = {}
    await goTo("background")
    expect(phone.shown).toEqual([book])
  })

  it("loses a book that was deleted, or whose files were removed", async () => {
    phone.books = { lamp: { readaloud: { downloadStatus: "NONE" } } }
    await goTo("background")
    expect(phone.shown).toEqual([episode])
    phone.shown = [book]
    phone.books = {}
    await goTo("active")
    await goTo("background")
    expect(phone.shown).toEqual([])
  })

  it("keeps an audiobook whose readaloud was downloaded since, which took its files' place", async () => {
    phone.shown = [continueLink({ book: "lamp", format: "audiobook" })]
    phone.books = {
      lamp: {
        audiobook: { downloadStatus: "NONE" },
        readaloud: { downloadStatus: "DOWNLOADED" },
      },
    }
    await goTo("background")
    expect(phone.shown).toHaveLength(1)
  })

  it("loses an episode that was heard to its end, but not while it plays", async () => {
    phone.episodes = { "7": { played: true } }
    phone.playing = "7"
    await goTo("background")
    expect(phone.shown).toEqual([book, episode])
    phone.playing = null
    await goTo("active")
    await goTo("background")
    expect(phone.shown).toEqual([book])
  })
})

describe("the widget when the podcast library changes", () => {
  const change = async () => {
    phone.episodes = { "7": { played: true } }
    phone.libraryChanged()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }

  it("loses the episode that ended while the phone was locked", async () => {
    await goTo("background")
    await change()
    expect(phone.shown).toEqual([book])
  })

  it("is left alone while the app is on the screen", async () => {
    await change()
    expect(phone.shown).toEqual([book, episode])
  })
})
