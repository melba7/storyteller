// LOFI-FORK: tests for playing on what the Home Screen widget shows (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

const phone = vi.hoisted(() => ({
  did: [] as string[],
  closePage: () => {},
  sheetsGone: Promise.resolve(),
  playerIsUp: false,
  downloaded: ["readaloud"],
  shelf: {
    isPlaying: false,
    isLoading: false,
    book: null as string | null,
    format: null as string | null,
    tracks: [] as object[],
  },
}))
vi.mock("@/logger", () => ({ logger: { error() {} } }))
// A page that opens runs its effect at once, and its end when it closes.
vi.mock("react", () => ({
  useEffect: (effect: () => () => void) => {
    phone.closePage = effect()
  },
}))
type Page = string | { params: { uuid: string; format: string } }
const named = (page: Page) =>
  typeof page === "string"
    ? `to ${page}`
    : `${page.params.uuid} ${page.params.format}`
vi.mock("expo-router", () => ({
  router: {
    dismissTo: (page: Page) => phone.did.push(`back ${named(page)}`),
    navigate: (page: Page) =>
      phone.did.push(
        `${typeof page === "string" ? "go" : "show"} ${named(page)}`,
      ),
  },
}))
vi.mock("@/modules/readium", () => ({
  Storyteller: {
    play: () => {
      phone.did.push("play the book")
      return Promise.resolve()
    },
  },
}))
vi.mock("@/store/store", () => ({ store: { getState: () => phone.shelf } }))
vi.mock("@/store/selectors/bookshelfSelectors", () => ({
  getIsPlaying: (shelf: typeof phone.shelf) => shelf.isPlaying,
  getIsAudioLoading: (shelf: typeof phone.shelf) => shelf.isLoading,
  getCurrentlyPlayingBookUuid: (shelf: typeof phone.shelf) => shelf.book,
  getCurrentlyPlayingFormat: (shelf: typeof phone.shelf) => shelf.format,
  getTracks: (shelf: typeof phone.shelf) => shelf.tracks,
}))
vi.mock("@/database/books", () => ({
  getBook: () =>
    Promise.resolve(
      Object.fromEntries(
        phone.downloaded.map((format) => [
          format,
          { downloadStatus: "DOWNLOADED" },
        ]),
      ),
    ),
}))
vi.mock("@/modules/podcasts/db", () => ({
  getEpisode: (id: string) =>
    Promise.resolve(id === "gone" ? null : { id, showId: "s" }),
  getShow: (id: string) => Promise.resolve({ id }),
}))
vi.mock("@/modules/podcasts/index", () => ({
  Podcasts: { sheetsGone: () => phone.sheetsGone },
}))
vi.mock("@/modules/podcasts/playerGate", () => ({
  playerIsUp: () => phone.playerIsUp,
  openPlayer: () => phone.did.push("open the player"),
}))
vi.mock("@/modules/podcasts/playerInstance", () => ({
  player: {
    playEpisode: ({ id }: { id: string }, show: { id: string }) => {
      phone.did.push(`play episode ${id} of ${show.id}`)
      return Promise.resolve()
    },
  },
}))

vi.mock("./tidyWidget", () => ({}))

import { NEW_HREF } from "@/modules/podcasts/routes"
import { type UUID } from "@/uuid"

import { useBookPlayerPage } from "./bookPlayerPage"
import { continueListening, useContinue } from "./continueListening"
import { bookIsOpen } from "./playOnceOpen"

const lamp = { book: "lamp", format: "readaloud" } as const
const lampIsOpen = () => {
  bookIsOpen({ bookUuid: "lamp" as UUID, format: "readaloud" })
}
const open = {
  isPlaying: false,
  isLoading: false,
  book: "lamp",
  format: "readaloud",
  tracks: [{}],
}

beforeEach(() => {
  phone.closePage()
  phone.closePage = () => {}
  phone.did = []
  phone.sheetsGone = Promise.resolve()
  phone.playerIsUp = false
  phone.downloaded = ["readaloud"]
  phone.shelf = { ...open, book: null, format: null, tracks: [] }
})

/** The tap on the widget, until the book's page is asked for. */
async function tap(what: Parameters<typeof continueListening>[0]) {
  continueListening(what)
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe("a book from the widget", () => {
  it("is shown over Books home, and plays when its page has opened it", async () => {
    await tap(lamp)
    expect(phone.did).toEqual(["back to /", "show lamp readaloud"])
    lampIsOpen()
    expect(phone.did.at(-1)).toBe("play the book")
  })

  it("plays at once when it is open already, over its reader", () => {
    phone.shelf = open
    continueListening(lamp)
    expect(phone.did).toEqual(["show lamp readaloud", "play the book"])
  })

  it("is gone back to when its speed or its chapters lie over its player", () => {
    phone.shelf = { ...open, isPlaying: true }
    useBookPlayerPage()
    continueListening(lamp)
    expect(phone.did).toEqual(["back lamp readaloud"])
    phone.closePage()
    continueListening(lamp)
    expect(phone.did.at(-1)).toBe("show lamp readaloud")
  })

  it("is shown over Books home when another book's player was open", async () => {
    phone.shelf = { ...open, book: "salt" }
    useBookPlayerPage()
    await tap(lamp)
    expect(phone.did).toEqual(["back to /", "show lamp readaloud"])
  })

  it("waits while it is still being opened", async () => {
    phone.shelf = { ...open, isLoading: true }
    await tap(lamp)
    expect(phone.did).not.toContain("play the book")
    lampIsOpen()
    expect(phone.did.at(-1)).toBe("play the book")
  })

  it("goes on when it plays already", () => {
    phone.shelf = { ...open, isPlaying: true }
    continueListening(lamp)
    expect(phone.did).toEqual(["show lamp readaloud"])
  })

  it("is opened again when its audiobook is the one that plays", async () => {
    phone.shelf = { ...open, format: "audiobook", isPlaying: true }
    await tap(lamp)
    expect(phone.did).toEqual(["back to /", "show lamp readaloud"])
    lampIsOpen()
    expect(phone.did.at(-1)).toBe("play the book")
  })

  it("plays as a readaloud when that took the place of the audiobook", async () => {
    await tap({ book: "lamp", format: "audiobook" })
    expect(phone.did).toEqual(["back to /", "show lamp readaloud"])
    lampIsOpen()
    expect(phone.did.at(-1)).toBe("play the book")
  })

  it("is shown as asked when nothing of it is on the phone, so its page can say so", async () => {
    phone.downloaded = []
    await tap({ book: "lamp", format: "audiobook" })
    expect(phone.did).toEqual(["back to /", "show lamp audiobook"])
  })

  it("leaves Podcasts and its last sheet first, or its player never opens", async () => {
    let gone = () => {}
    phone.sheetsGone = new Promise<void>((resolve) => {
      gone = resolve
    })
    phone.shelf = open
    useContinue("podcasts")
    continueListening(lamp)
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(phone.did).toEqual(["back to /"])
    gone()
    await vi.waitFor(() => {
      expect(phone.did).toEqual([
        "back to /",
        "show lamp readaloud",
        "play the book",
      ])
    })
  })
})

describe("an episode from the widget", () => {
  it("plays, with the player over Podcasts", async () => {
    useContinue("podcasts")
    continueListening({ episode: "7" })
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["open the player", "play episode 7 of s"])
    })
  })

  it("opens Podcasts first when Books is on the screen", async () => {
    continueListening({ episode: "7" })
    expect(phone.did).toEqual(["back to /", `go to ${NEW_HREF}`])
    // Books home may be drawn anew on the way. It leaves the episode to Podcasts.
    useContinue("books")
    phone.did = []
    useContinue("podcasts")
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["open the player", "play episode 7 of s"])
    })
  })

  it("waits until the last sheet of Books is gone, or its player never opens", async () => {
    let gone = () => {}
    phone.sheetsGone = new Promise<void>((resolve) => {
      gone = resolve
    })
    continueListening({ episode: "7" })
    phone.did = []
    useContinue("podcasts")
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(phone.did).toEqual([])
    gone()
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["open the player", "play episode 7 of s"])
    })
  })

  it("does not open the player a second time", async () => {
    phone.playerIsUp = true
    useContinue("podcasts")
    continueListening({ episode: "7" })
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["play episode 7 of s"])
    })
  })

  it("is left when its show was unfollowed", async () => {
    useContinue("podcasts")
    continueListening({ episode: "gone" })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(phone.did).toEqual([])
  })
})
