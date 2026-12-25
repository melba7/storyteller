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
  useEffect: (effect: () => (() => void) | undefined) => {
    phone.closePage = effect() ?? (() => {})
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

import { sectionNow, showSection } from "@/apple-look/section"
import { rememberTabFrom, resetLastTab } from "@/modules/podcasts/lastTab"
import { launchToContinue } from "@/modules/podcasts/launchSection"
import { type UUID } from "@/uuid"

import { useBookPlayerPage } from "./bookPlayerPage"
import {
  continueFromWidget,
  continueListening,
  useContinue,
} from "./continueListening"
import { bookIsOpen } from "./playOnceOpen"

const BOOKS = "back to /podcasts/(tabs)/(home)/books"
/** The tabs are in front. Without this the reader is. */
const inTheTabs = () => rememberTabFrom(["podcasts", "(tabs)", "(home)"])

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
  resetLastTab()
  showSection("podcasts")
})

/** The tap on the widget, until the book's page is asked for. */
async function tap(what: Parameters<typeof continueFromWidget>[0]) {
  continueFromWidget(what)
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe("a book from the widget", () => {
  it("is shown over Books in the tabs, and plays when its page has opened it", async () => {
    await tap(lamp)
    expect(phone.did).toEqual([BOOKS, "show lamp readaloud"])
    expect(sectionNow()).toBe("books")
    lampIsOpen()
    expect(phone.did.at(-1)).toBe("play the book")
  })

  it("plays at once when it is open already, over its reader", () => {
    phone.shelf = open
    continueFromWidget(lamp)
    expect(phone.did).toEqual(["show lamp readaloud", "play the book"])
  })

  it("is gone back to when its speed or its chapters lie over its player", () => {
    phone.shelf = { ...open, isPlaying: true }
    useBookPlayerPage()
    continueFromWidget(lamp)
    expect(phone.did).toEqual(["back lamp readaloud"])
    phone.closePage()
    continueFromWidget(lamp)
    expect(phone.did.at(-1)).toBe("show lamp readaloud")
  })

  it("is shown over the tabs when another book's player was open", async () => {
    phone.shelf = { ...open, book: "salt" }
    useBookPlayerPage()
    await tap(lamp)
    expect(phone.did).toEqual([BOOKS, "show lamp readaloud"])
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
    continueFromWidget(lamp)
    expect(phone.did).toEqual(["show lamp readaloud"])
  })

  it("is opened again when its audiobook is the one that plays", async () => {
    phone.shelf = { ...open, format: "audiobook", isPlaying: true }
    await tap(lamp)
    expect(phone.did).toEqual([BOOKS, "show lamp readaloud"])
    lampIsOpen()
    expect(phone.did.at(-1)).toBe("play the book")
  })

  it("plays as a readaloud when that took the place of the audiobook", async () => {
    await tap({ book: "lamp", format: "audiobook" })
    expect(phone.did).toEqual([BOOKS, "show lamp readaloud"])
    lampIsOpen()
    expect(phone.did.at(-1)).toBe("play the book")
  })

  it("is shown as asked when nothing of it is on the phone, so its page can say so", async () => {
    phone.downloaded = []
    await tap({ book: "lamp", format: "audiobook" })
    expect(phone.did).toEqual([BOOKS, "show lamp audiobook"])
  })

  it("leaves the tabs' last sheet first, or its player never opens", async () => {
    let gone = () => {}
    phone.sheetsGone = new Promise<void>((resolve) => {
      gone = resolve
    })
    phone.shelf = open
    inTheTabs()
    continueFromWidget(lamp)
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(phone.did).toEqual([BOOKS])
    gone()
    await vi.waitFor(() => {
      expect(phone.did).toEqual([BOOKS, "show lamp readaloud", "play the book"])
    })
  })
})

describe("a book from a page of the app", () => {
  it("opens its player over the page one is on, so that closing it leads back there", async () => {
    inTheTabs()
    showSection("books")
    continueListening(lamp)
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["show lamp readaloud"])
    })
    lampIsOpen()
    expect(phone.did.at(-1)).toBe("play the book")
  })

  it("goes on when it plays already, without a jump back", async () => {
    phone.shelf = { ...open, isPlaying: true }
    inTheTabs()
    continueListening(lamp)
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["show lamp readaloud"])
    })
  })

  it("waits until the sheet it was chosen in is gone, or its player never opens", async () => {
    let gone = () => {}
    phone.sheetsGone = new Promise<void>((resolve) => {
      gone = resolve
    })
    inTheTabs()
    continueListening(lamp)
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(phone.did).toEqual([])
    gone()
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["show lamp readaloud"])
    })
  })
})

describe("an episode from the widget", () => {
  it("plays, with the player over the tabs", async () => {
    inTheTabs()
    showSection("books")
    continueFromWidget({ episode: "7" })
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["open the player", "play episode 7 of s"])
    })
    expect(sectionNow()).toBe("podcasts")
  })

  it("leaves a book's reader first, and waits until its last sheet is gone", async () => {
    let gone = () => {}
    phone.sheetsGone = new Promise<void>((resolve) => {
      gone = resolve
    })
    continueFromWidget({ episode: "7" })
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(phone.did).toEqual(["back to /podcasts/(tabs)/(home)"])
    gone()
    await vi.waitFor(() => {
      expect(phone.did.slice(1)).toEqual([
        "open the player",
        "play episode 7 of s",
      ])
    })
  })

  it("is gone on to by the tabs when the widget started the app", async () => {
    launchToContinue({ episode: "7" })
    inTheTabs()
    useContinue()
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["open the player", "play episode 7 of s"])
    })
    // Drawn anew, the tabs do not play it again.
    phone.did = []
    useContinue()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(phone.did).toEqual([])
  })

  it("does not open the player a second time", async () => {
    phone.playerIsUp = true
    inTheTabs()
    continueFromWidget({ episode: "7" })
    await vi.waitFor(() => {
      expect(phone.did).toEqual(["play episode 7 of s"])
    })
  })

  it("is left when its show was unfollowed", async () => {
    inTheTabs()
    continueFromWidget({ episode: "gone" })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(phone.did).toEqual([])
  })
})
