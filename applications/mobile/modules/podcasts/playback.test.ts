// LOFI-FORK: the podcasts section's player controller (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { PodcastsEvents } from "./index"
import type { Show, StoredEpisode } from "./library"
import {
  type NativePlayer,
  type PlaybackDeps,
  createPlayback,
  nativeIdFor,
} from "./playback"
import { shouldNotifyListen, showsMiniPlayer } from "./playbackRules"
import { DEFAULT_SHOW_SETTINGS } from "./showSettings"

// MARK: Controller

function episode(overrides: Partial<StoredEpisode> = {}): StoredEpisode {
  return {
    id: "e1",
    showId: "s1",
    guid: "g1",
    title: "Episode one",
    publishedAt: 1000,
    durationSeconds: 600,
    notes: "",
    audioUrl: "https://cdn.example.com/1.mp3",
    audioType: "audio/mpeg",
    audioBytes: null,
    imageUrl: null,
    season: null,
    number: null,
    transcriptUrl: null,
    transcriptType: null,
    people: [],
    chaptersUrl: null,
    positionSeconds: 0,
    played: false,
    lastPlayedAt: null,
    archived: false,
    starredAt: null,
    ...overrides,
  }
}

const show: Show = {
  id: "s1",
  feedUrl: "https://example.com/rss",
  title: "The Show",
  author: null,
  description: "",
  imageUrl: "https://example.com/art.jpg",
  link: null,
  language: null,
  addedAt: 1,
  refreshedAt: 1,
  artworkColor: null,
  ownPosition: null,
  categories: [],
  funding: [],
  people: [],
  settings: DEFAULT_SHOW_SETTINGS,
}

function setup(last: StoredEpisode | null = null) {
  const handlers: Partial<PodcastsEvents> = {}
  const native = {
    load: vi.fn(() => Promise.resolve()),
    play: vi.fn(() => Promise.resolve()),
    pause: vi.fn(() => Promise.resolve()),
    togglePlayPause: vi.fn(() => Promise.resolve()),
    seekTo: vi.fn(() => Promise.resolve()),
    skipBy: vi.fn((_seconds: number) =>
      Promise.resolve<number | undefined>(undefined),
    ),
    setRate: vi.fn((rate: number) => Promise.resolve(rate)),
    artworkColor: vi.fn(() => Promise.resolve<string | null>("#336699")),
    addListener: vi.fn((name: keyof PodcastsEvents, listener: never) => {
      ;(handlers as Record<string, unknown>)[name] = listener
      return { remove: () => {} }
    }),
  }
  const ticks: { callback: () => void; ms: number }[] = []
  const deps = {
    native: native as unknown as NativePlayer,
    savePlayback: vi.fn<PlaybackDeps["savePlayback"]>(() => Promise.resolve()),
    saveArtworkColor: vi.fn(() => Promise.resolve()),
    lastPlayed: vi.fn(() => Promise.resolve(last && { episode: last, show })),
    getShow: vi.fn(() => Promise.resolve<Show | null>(show)),
    getEpisode: vi.fn((_id: string) =>
      Promise.resolve<StoredEpisode | null>(null),
    ),
    setInterval: vi.fn((callback: () => void, ms: number) => {
      ticks.push({ callback, ms })
      return ticks.length
    }),
    clearInterval: vi.fn(),
    playedWithin: vi.fn(() => 0),
    playThroughDownload: vi.fn((): Promise<boolean> | boolean => false),
    connectionReturns: vi.fn(() => 0),
    leaveUpNext: vi.fn(() => Promise.resolve()),
  } satisfies PlaybackDeps
  const playback = createPlayback(deps)
  const state = (
    position: number,
    isPlaying: boolean,
    extra: Record<string, unknown> = {},
  ) =>
    handlers.onPlaybackState?.({
      episodeId: "e1",
      position,
      duration: 600,
      isPlaying,
      isBuffering: false,
      rate: 1,
      ...extra,
    })
  return { playback, native, deps, handlers, ticks, state }
}

describe("the wait before a stream starts", () => {
  it("shows while Swift checks the start, and ends when it says so", async () => {
    const { playback, state } = setup()
    await playback.playEpisode(episode(), show)
    expect(playback.getView().checkingStart).toBe(false)
    state(0, false, { isBuffering: true, checkingStart: true })
    expect(playback.getView()).toMatchObject({
      checkingStart: true,
      isBuffering: true,
      isPlaying: false,
    })
    state(0.4, true)
    expect(playback.getView()).toMatchObject({
      checkingStart: false,
      isPlaying: true,
    })
  })

  it("shows that a stream's skips come from the Mac's marks, until the next episode loads", async () => {
    const { playback, state } = setup()
    await playback.playEpisode(episode(), show)
    expect(playback.getView().macMarks).toBe(false)
    state(1, true, { macMarks: true })
    expect(playback.getView().macMarks).toBe(true)
    state(2, true)
    expect(playback.getView().macMarks).toBe(false)
    state(3, true, { macMarks: true })
    await playback.playEpisode(episode({ id: "e2" }), show)
    expect(playback.getView().macMarks).toBe(false)
  })

  it("is not kept for the next episode that loads", async () => {
    const { playback, state } = setup()
    await playback.playEpisode(episode(), show)
    state(0, false, { isBuffering: true, checkingStart: true })
    await playback.playEpisode(episode({ id: "e2" }), show)
    expect(playback.getView().checkingStart).toBe(false)
  })
})

describe("an episode that Swift starts from Up Next", () => {
  it("becomes the loaded episode, with its show", async () => {
    const next = episode({
      id: "e2",
      title: "Episode two",
      positionSeconds: 90,
    })
    const { playback, deps, handlers } = setup()
    deps.getEpisode.mockResolvedValue(next)
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2" })
    await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e2"))
    const view = playback.getView()
    expect(view.show?.id).toBe("s1")
    expect(view.loaded).toBe(true)
    expect(view.position).toBe(90)
    expect(view.isBuffering).toBe(true)
  })

  it("carries the note about episodes passed over with no signal", async () => {
    const { playback, deps, handlers } = setup()
    deps.getEpisode.mockResolvedValue(episode({ id: "e2" }))
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 2 })
    await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e2"))
    expect(playback.getView().notice).toBe(
      "2 episodes aren’t on your phone. They stay in Up Next.",
    )
  })

  it("drops that note when the listener acts or the next episode loads", async () => {
    const { playback, deps, handlers } = setup()
    deps.getEpisode.mockResolvedValue(episode({ id: "e2" }))
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 1 })
    await vi.waitFor(() => expect(playback.getView().notice).not.toBeNull())
    await playback.togglePlayPause()
    expect(playback.getView().notice).toBeNull()

    deps.connectionReturns.mockReturnValue(1)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 1 })
    await vi.waitFor(() => expect(playback.getView().notice).not.toBeNull())
    await playback.skip(30)
    expect(playback.getView().notice).toBeNull()

    deps.connectionReturns.mockReturnValue(2)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 1 })
    await vi.waitFor(() => expect(playback.getView().notice).not.toBeNull())
    await playback.seekTo(10)
    expect(playback.getView().notice).toBeNull()

    deps.connectionReturns.mockReturnValue(3)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 1 })
    await vi.waitFor(() => expect(playback.getView().notice).not.toBeNull())
    await playback.playEpisode(episode({ id: "e3" }), show)
    expect(playback.getView().notice).toBeNull()
  })

  it("goes by itself after 12 seconds", async () => {
    vi.useFakeTimers()
    try {
      const { playback, deps, handlers } = setup()
      deps.getEpisode.mockResolvedValue(episode({ id: "e2" }))
      await playback.playEpisode(episode(), show)
      handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 1 })
      await vi.waitFor(() => expect(playback.getView().notice).not.toBeNull())
      vi.advanceTimersByTime(11_000)
      expect(playback.getView().notice).not.toBeNull()
      vi.advanceTimersByTime(1_500)
      expect(playback.getView().notice).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it("is not set again for the same count unless the connection came back", async () => {
    const { playback, deps, handlers } = setup()
    deps.getEpisode.mockResolvedValue(episode({ id: "e2" }))
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 2 })
    await vi.waitFor(() => expect(playback.getView().notice).not.toBeNull())
    await playback.seekTo(10)
    expect(playback.getView().notice).toBeNull()

    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 2 })
    await vi.waitFor(() => expect(playback.getView().position).toBe(0))
    expect(playback.getView().notice).toBeNull()

    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 3 })
    await vi.waitFor(() => expect(playback.getView().notice).not.toBeNull())
    await playback.seekTo(10)

    deps.connectionReturns.mockReturnValue(1)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2", passedOver: 3 })
    await vi.waitFor(() => expect(playback.getView().notice).not.toBeNull())
  })

  it("then follows that episode's state", async () => {
    const { playback, deps, handlers } = setup()
    deps.getEpisode.mockResolvedValue(episode({ id: "e2" }))
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2" })
    await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e2"))
    handlers.onPlaybackState?.({
      episodeId: "e2",
      position: 5,
      duration: 600,
      isPlaying: true,
      isBuffering: false,
      rate: 1,
    })
    expect(playback.getView()).toMatchObject({ isPlaying: true, position: 5 })
  })

  it("is ignored when the library and Up Next both lack the episode", async () => {
    const { playback, deps, handlers } = setup()
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackAdvanced?.({ episodeId: "gone" })
    await vi.waitFor(() => expect(deps.getEpisode).toHaveBeenCalledWith("gone"))
    expect(playback.getView().episode?.id).toBe("e1")
  })

  describe("and the listener takes back the ad the one before ended with", () => {
    const old = episode({ id: "e1", durationSeconds: 1800 })
    const next = episode({ id: "e2", positionSeconds: 90 })
    const back = {
      episodeId: "e1",
      wentBackTo: 1700,
      leftId: "e2",
      leftPosition: 90,
    }

    async function intoTheNext(library: StoredEpisode[]) {
      const all = setup()
      all.deps.getEpisode.mockImplementation((id: string) =>
        Promise.resolve(library.find((one) => one.id === id) ?? null),
      )
      await all.playback.playEpisode(old, show)
      all.handlers.onPlaybackEnded?.({
        episodeId: "e1",
        position: 1800,
        duration: 1800,
        played: true,
      })
      all.handlers.onUpNextChange?.({
        items: [
          {
            id: "e2",
            url: "https://cdn.example.com/2.mp3",
            type: "audio/mpeg",
            title: "Episode two",
            showTitle: "Show",
            artworkUrl: null,
            position: 90,
          },
        ],
      })
      all.handlers.onPlaybackAdvanced?.({ episodeId: "e2" })
      await vi.waitFor(() =>
        expect(all.playback.getView().episode?.id).toBe("e2"),
      )
      all.handlers.onPlaybackState?.({
        episodeId: "e2",
        position: 97,
        duration: 600,
        isPlaying: true,
        isBuffering: false,
        rate: 1,
      })
      all.deps.savePlayback.mockClear()
      return all
    }

    it("goes back to that ad, and the episode is not played any more", async () => {
      const { playback, deps, handlers } = await intoTheNext([
        { ...old, played: true, positionSeconds: 1800 },
        next,
      ])
      handlers.onPlaybackAdvanced?.(back)
      await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e1"))
      expect(playback.getView()).toMatchObject({
        position: 1700,
        loaded: true,
        isBuffering: true,
      })
      expect(playback.getView().episode?.played).toBe(false)
      expect(deps.savePlayback).toHaveBeenLastCalledWith(
        "e1",
        1700,
        false,
        true,
      )
    })

    it("gives the episode in between the place it had", async () => {
      const { playback, deps, handlers } = await intoTheNext([old, next])
      handlers.onPlaybackAdvanced?.(back)
      await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e1"))
      expect(deps.savePlayback.mock.calls[0]?.slice(0, 3)).toEqual([
        "e2",
        90,
        false,
      ])
      expect(deps.savePlayback).toHaveBeenCalledTimes(2)
    })

    it("follows that episode's state again", async () => {
      const { playback, handlers } = await intoTheNext([old, next])
      handlers.onPlaybackAdvanced?.(back)
      await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e1"))
      handlers.onPlaybackState?.({
        episodeId: "e1",
        position: 1702,
        duration: 1800,
        isPlaying: true,
        isBuffering: false,
        rate: 1,
      })
      expect(playback.getView()).toMatchObject({
        position: 1702,
        isPlaying: true,
      })
    })

    it("knows an episode that neither the library nor Up Next has", async () => {
      const { playback, handlers } = await intoTheNext([next])
      handlers.onPlaybackAdvanced?.(back)
      await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e1"))
      expect(playback.getView()).toMatchObject({ position: 1700 })
      expect(playback.getView().show?.id).toBe("s1")
    })
  })

  // This used to assert that an episode the library lacks froze the player on the old one.
  it("follows an episode only Up Next knows, built from its queue item", async () => {
    const { playback, handlers } = setup()
    await playback.playEpisode(episode(), show)
    handlers.onUpNextChange?.({
      items: [
        {
          id: "preview:x#g9",
          showId: "preview:x",
          url: "https://cdn.example.com/9.mp3",
          type: "audio/mpeg",
          title: "Unfollowed one",
          showTitle: "Other",
          artworkUrl: "https://example.com/9.jpg",
          duration: 300,
          position: 12,
        },
      ],
    })
    handlers.onUpNextChange?.({ items: [] }) // Swift drops it before it announces it
    handlers.onPlaybackAdvanced?.({ episodeId: "preview:x#g9" })
    await vi.waitFor(() =>
      expect(playback.getView().episode?.id).toBe("preview:x#g9"),
    )
    expect(playback.getView()).toMatchObject({
      loaded: true,
      position: 12,
      duration: 300,
    })
    expect(playback.getView().episode).toMatchObject({
      title: "Unfollowed one",
      audioUrl: "https://cdn.example.com/9.mp3",
    })
    handlers.onPlaybackState?.({
      episodeId: "preview:x#g9",
      position: 40,
      duration: 300,
      isPlaying: true,
      isBuffering: false,
      rate: 1,
    })
    expect(playback.getView()).toMatchObject({ isPlaying: true, position: 40 })
  })
})

describe("an Up Next start racing a tap on another episode", () => {
  it("leaves the tapped episode showing when the advance finishes reading later", async () => {
    const { playback, deps, handlers } = setup()
    await playback.playEpisode(episode(), show)
    let readNext: (found: StoredEpisode | null) => void = () => {}
    deps.getEpisode.mockReturnValueOnce(
      new Promise<StoredEpisode | null>((resolve) => {
        readNext = resolve
      }),
    )
    handlers.onPlaybackAdvanced?.({ episodeId: "e2" })
    await playback.playEpisode(episode({ id: "e3", title: "Tapped" }), show)
    readNext(episode({ id: "e2" }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(playback.getView().episode?.id).toBe("e3")
    handlers.onPlaybackState?.({
      episodeId: "e3",
      position: 7,
      duration: 600,
      isPlaying: true,
      isBuffering: false,
      rate: 1,
    })
    expect(playback.getView()).toMatchObject({ isPlaying: true, position: 7 })
  })
})

describe("two Up Next starts in a row", () => {
  it("follows the later one even when the earlier one's read ends first", async () => {
    const { playback, deps, handlers } = setup()
    await playback.playEpisode(episode(), show)
    const reads: ((found: StoredEpisode | null) => void)[] = []
    deps.getEpisode.mockImplementation(
      () =>
        new Promise<StoredEpisode | null>((resolve) => {
          reads.push(resolve)
        }),
    )
    handlers.onPlaybackAdvanced?.({ episodeId: "e2" })
    handlers.onPlaybackAdvanced?.({ episodeId: "e3" })
    reads[0]?.(episode({ id: "e2" }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    reads[1]?.(episode({ id: "e3" }))
    await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e3"))
  })
})

describe("playing a row read a while ago", () => {
  it("starts from the place saved since, not the row's old one", async () => {
    // A search result read at 0:00, then listened to for ten minutes from another screen.
    const { playback, deps, native } = setup()
    deps.getEpisode.mockResolvedValue(
      episode({ positionSeconds: 600, played: false }),
    )
    await playback.playEpisode(episode({ positionSeconds: 0 }), show)
    expect(playback.getView().position).toBe(600)
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ savedPosition: 600 }),
    )
  })

  it("keeps a start the listener chose", async () => {
    const { playback, deps, native } = setup()
    deps.getEpisode.mockResolvedValue(episode({ positionSeconds: 600 }))
    await playback.playFrom(episode(), show, 42)
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ savedPosition: 42 }),
    )
  })
})

describe("playing a list's row, with only the start of its notes", () => {
  it.each([false, true])(
    "loads the full notes (a chosen start: %s)",
    async (chosen) => {
      const { playback, deps, native } = setup()
      deps.getEpisode.mockResolvedValue(episode({ notes: "Start and rest" }))
      const row = episode({ notes: "Start", partial: true })
      await (chosen
        ? playback.playFrom(row, show, 42)
        : playback.playEpisode(row, show))
      expect(native.load).toHaveBeenCalledWith(
        expect.objectContaining({ notes: "Start and rest" }),
      )
      expect(playback.getView().episode).not.toHaveProperty("partial")
    },
  )
})

describe("an episode built from its Up Next item", () => {
  it("has no date rather than January 1970", async () => {
    const { episodeFromQueueItem } = await import("./playback")
    const built = episodeFromQueueItem({
      id: "preview:x#g9",
      showId: "preview:x",
      url: "https://cdn.example.com/9.mp3",
      type: "audio/mpeg",
      title: "Unfollowed one",
      showTitle: "Other",
      duration: 300,
      position: 12,
    })
    expect(built.publishedAt).toBeNull()
  })
})

describe("playEpisode", () => {
  it("loads the episode at its saved place and plays it", async () => {
    const { playback, native } = setup()
    await playback.playEpisode(episode({ positionSeconds: 120 }), show)
    expect(native.load).toHaveBeenCalledWith({
      episodeId: "e1",
      showId: "s1",
      url: "https://cdn.example.com/1.mp3",
      title: "Episode one",
      showTitle: "The Show",
      artworkUrl: "https://example.com/art.jpg",
      savedPosition: 120,
      duration: 600,
      played: false,
      autoplay: true,
      audioType: "audio/mpeg",
      chaptersUrl: null,
      playThroughDownload: false,
      language: null,
      notes: "",
      showLink: null,
    })
    expect(playback.getView().episode?.id).toBe("e1")
    expect(playback.getView().position).toBe(120)
    expect(playback.getView().isBuffering).toBe(true)
  })

  it("hands over the notes without the addresses behind their links", async () => {
    const { playback, native } = setup()
    const notes = "Sponsored by [Better Help](https://betterhelp.com/show)."
    await playback.playEpisode(episode({ notes }), show)
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ notes: "Sponsored by Better Help." }),
    )
  })

  it("asks about an episode that starts, not about a resume", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    expect(deps.playThroughDownload).toHaveBeenCalledTimes(1)
    expect(deps.playThroughDownload).toHaveBeenCalledWith(episode(), show)
    state(5, false)
    await playback.playEpisode(episode(), show)
    expect(deps.playThroughDownload).toHaveBeenCalledTimes(1)
  })

  it("loads at once, with the answer and the show's language", async () => {
    const { playback, native, deps } = setup()
    deps.playThroughDownload.mockResolvedValueOnce(true)
    await playback.playEpisode(episode(), { ...show, language: "en" })
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ playThroughDownload: true, language: "en" }),
    )
  })

  it("does not play through the download when nothing says to", async () => {
    const { playback, native } = setup()
    await playback.playEpisode(episode(), show)
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ playThroughDownload: false }),
    )
  })

  it("loads only after the answer, and a newer play wins over one that is deciding", async () => {
    const { playback, native, deps } = setup()
    let answer: (through: boolean) => void = () => {}
    deps.playThroughDownload.mockImplementationOnce(
      () => new Promise<boolean>((done) => (answer = done)),
    )
    const first = playback.playEpisode(episode({ id: "e1" }), show)
    await Promise.resolve()
    expect(native.load).not.toHaveBeenCalled()
    await playback.playEpisode(episode({ id: "e2" }), show)
    expect(native.load).toHaveBeenCalledTimes(1)
    answer(true)
    await first
    expect(native.load).toHaveBeenCalledTimes(1)
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ episodeId: "e2" }),
    )
  })

  it("loads anyway, as a plain stream, when the question fails", async () => {
    const { playback, native, deps } = setup()
    deps.playThroughDownload.mockRejectedValueOnce(new Error("no"))
    await playback.playEpisode(episode(), show)
    expect(native.load).toHaveBeenCalledTimes(1)
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ playThroughDownload: false }),
    )
  })

  it("shows the start of a played episode as zero", async () => {
    const { playback } = setup()
    await playback.playEpisode(
      episode({ positionSeconds: 300, played: true }),
      show,
    )
    expect(playback.getView().position).toBe(0)
  })

  it("works out the show's colour once and keeps it", async () => {
    const { playback, native, deps } = setup()
    await playback.playEpisode(episode(), show)
    await vi.waitFor(() =>
      expect(playback.getView().show?.artworkColor).toBe("#336699"),
    )
    expect(deps.saveArtworkColor).toHaveBeenCalledWith("s1", "#336699")
    await playback.playEpisode(episode({ id: "e2" }), playback.getView().show)
    expect(native.artworkColor).toHaveBeenCalledTimes(1)
  })

  it("resumes the same episode instead of loading it again", async () => {
    const { playback, native, state } = setup()
    await playback.playEpisode(episode(), show)
    state(10, false)
    await playback.playEpisode(episode(), show)
    expect(native.load).toHaveBeenCalledTimes(1)
    expect(native.play).toHaveBeenCalledTimes(1)
  })

  it("shows a readable message when loading fails", async () => {
    const { playback, native } = setup()
    native.load.mockRejectedValueOnce(
      new Error("This episode has no playable link."),
    )
    await playback.playEpisode(episode(), show)
    expect(playback.getView().error).toBe("This episode has no playable link.")
    expect(playback.getView().isBuffering).toBe(false)
  })

  it("pauses the old episode when the new one fails to load", async () => {
    const { playback, native, state } = setup()
    await playback.playEpisode(episode(), show)
    state(10, true, { loaded: true })
    native.load.mockRejectedValueOnce(new Error("No link."))
    await playback.playEpisode(episode({ id: "e2" }), show)
    expect(playback.getView().error).toBe("No link.")
    expect(native.pause).toHaveBeenCalledTimes(1)
  })

  it("does not pause when nothing was loaded before", async () => {
    const { playback, native } = setup()
    native.load.mockRejectedValueOnce(new Error("No link."))
    await playback.playEpisode(episode(), show)
    expect(native.pause).not.toHaveBeenCalled()
  })

  it("keeps a superseded load's failure off the newer episode", async () => {
    const { playback, native } = setup()
    let fail: (cause: Error) => void = () => {}
    native.load.mockImplementationOnce(
      () => new Promise<void>((_, reject) => (fail = reject)),
    )
    const first = playback.playEpisode(episode(), show)
    await vi.waitFor(() => expect(native.load).toHaveBeenCalledTimes(1))
    await playback.playEpisode(episode({ id: "e2" }), show)
    fail(new Error("old one failed"))
    await first
    expect(playback.getView().episode?.id).toBe("e2")
    expect(playback.getView().error).toBeNull()
  })

  it("stops the save clock when the new episode fails to load", async () => {
    const { playback, native, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(10, true, { loaded: true })
    expect(deps.setInterval).toHaveBeenCalledTimes(1)
    native.load.mockRejectedValueOnce(new Error("No link."))
    // The clock would save e2 at the start (and unplayed) every 15 seconds.
    await playback.playEpisode(
      episode({ id: "e2", positionSeconds: 300, played: true }),
      show,
    )
    expect(deps.clearInterval).toHaveBeenCalledWith(1)
  })

  it("says so when there is no native player", async () => {
    const { deps } = setup()
    const playback = createPlayback({ ...deps, native: null })
    await playback.playEpisode(episode(), show)
    expect(playback.getView().error).toBe("Podcasts need the iOS app.")
  })
})

describe("marking played when seconds are left", () => {
  it("saves as played when the window is entered, once", async () => {
    const { playback, deps, state } = setup()
    deps.playedWithin.mockReturnValue(30)
    await playback.playEpisode(episode(), show)
    state(500, true)
    expect(deps.savePlayback).not.toHaveBeenCalled()
    state(570, true)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 570, true, true)
    state(572, true)
    expect(deps.savePlayback).toHaveBeenCalledTimes(1)
  })

  it("saves again after a seek back out and in", async () => {
    const { playback, deps, state } = setup()
    deps.playedWithin.mockReturnValue(30)
    await playback.playEpisode(episode(), show)
    state(580, true)
    state(100, true)
    state(575, true)
    expect(deps.savePlayback).toHaveBeenCalledTimes(2)
  })

  it("does nothing when the setting is off", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(590, true)
    expect(deps.savePlayback).not.toHaveBeenCalled()
  })

  it("does not save a short episode as played the moment it starts", async () => {
    const { playback, deps, state } = setup()
    deps.playedWithin.mockReturnValue(60)
    await playback.playEpisode(episode(), show)
    state(0, true, { duration: 45 })
    expect(deps.savePlayback.mock.calls.some(([, , played]) => played)).toBe(
      false,
    )
    state(41, false, { duration: 45 })
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 41, true, true)
  })

  it("counts a pause inside the window as played", async () => {
    const { playback, deps, state } = setup()
    deps.playedWithin.mockReturnValue(60)
    await playback.playEpisode(episode(), show)
    state(530, true)
    deps.savePlayback.mockClear()
    state(545, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 545, true, true)
  })
})

describe("the next button starting another episode", () => {
  it("saves the place of the one that was playing", async () => {
    const { playback, deps, handlers, state } = setup()
    deps.getEpisode.mockResolvedValue(episode({ id: "e2" }))
    await playback.playEpisode(episode(), show)
    state(120, true)
    deps.savePlayback.mockClear()
    handlers.onPlaybackAdvanced?.({ episodeId: "e2" })
    await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e2"))
    expect(deps.savePlayback).toHaveBeenCalledWith("e1", 120, false, true)
  })

  it("does not save again for one that already ended", async () => {
    const { playback, deps, handlers } = setup()
    deps.getEpisode.mockResolvedValue(episode({ id: "e2" }))
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackEnded?.({
      episodeId: "e1",
      position: 600,
      duration: 600,
      played: true,
    })
    deps.savePlayback.mockClear()
    handlers.onPlaybackAdvanced?.({ episodeId: "e2" })
    await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e2"))
    // Only the new episode's place is saved; the one that ended is not saved again.
    expect(deps.savePlayback.mock.calls.map(([id]) => id)).toEqual(["e2"])
  })
})

describe("switching away before the real length is known", () => {
  it("keeps a resume past the feed's length unplayed", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(
      episode({ positionSeconds: 3660, durationSeconds: 3600 }),
      show,
    )
    // Until the audio loads, Swift reports the feed's length and the place as the seek target.
    state(3660, false, { duration: 3600, isBuffering: true })
    deps.savePlayback.mockClear()
    await playback.playEpisode(episode({ id: "e2" }), show)
    expect(deps.savePlayback).toHaveBeenCalledWith("e1", 3660, false, true)
  })

  it("keeps it unplayed with the mark-played setting on, too", async () => {
    const { playback, deps, state } = setup()
    deps.playedWithin.mockReturnValue(60)
    await playback.playEpisode(
      episode({ positionSeconds: 3660, durationSeconds: 3600 }),
      show,
    )
    state(3660, false, { duration: 3600, isBuffering: true })
    expect(deps.savePlayback).not.toHaveBeenCalledWith(
      "e1",
      3660,
      true,
      expect.anything(),
    )
  })
})

describe("playFrom", () => {
  it("loads a new episode at the given second, even if it was played", async () => {
    const { playback, native } = setup()
    await playback.playFrom(
      episode({ positionSeconds: 30, played: true }),
      show,
      95,
    )
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({
        savedPosition: 95,
        played: false,
        autoplay: true,
      }),
    )
    expect(playback.getView().position).toBe(95)
  })

  it("seeks the loaded episode and plays it", async () => {
    const { playback, native, state } = setup()
    await playback.playEpisode(episode(), show)
    state(10, false)
    await playback.playFrom(episode(), show, 95)
    expect(native.load).toHaveBeenCalledTimes(1)
    expect(native.seekTo).toHaveBeenCalledWith(95)
    expect(native.play).toHaveBeenCalledTimes(1)
  })

  it("loads an episode that is not loaded with the start marked as chosen", async () => {
    const { playback, native } = setup()
    await playback.playFrom(episode(), show, 95)
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ savedPosition: 95, startChosen: true }),
    )
  })

  it("leaves startChosen out of a plain play", async () => {
    const { playback, native } = setup()
    await playback.playEpisode(episode(), show)
    expect(native.load).toHaveBeenCalledWith(
      expect.not.objectContaining({ startChosen: expect.anything() }),
    )
  })

  it("only seeks when the episode is already playing", async () => {
    const { playback, native, state } = setup()
    await playback.playEpisode(episode(), show)
    state(10, true)
    await playback.playFrom(episode(), show, 95)
    expect(native.seekTo).toHaveBeenCalledWith(95)
    expect(native.play).not.toHaveBeenCalled()
  })
})

describe("keeping the place", () => {
  it("saves on pause", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(30, true)
    state(42, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 42, false, true)
  })

  it("saves every 15 seconds while playing, and stops when paused", async () => {
    const { playback, deps, ticks, state } = setup()
    await playback.playEpisode(episode(), show)
    state(30, true)
    expect(ticks).toHaveLength(1)
    expect(ticks[0]?.ms).toBe(15_000)
    state(45, true)
    expect(ticks).toHaveLength(1)
    ticks[0]?.callback()
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 45, false, true)
    state(46, false)
    expect(deps.clearInterval).toHaveBeenCalledWith(1)
  })

  it("saves where a seek lands", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(0, true)
    await playback.seekTo(200)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 200, false, true)
    await playback.seekTo(9000)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 600, true, true)
  })

  it("saves a skip, kept inside the episode", async () => {
    const { playback, native, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(5, true)
    await playback.skip(-10)
    expect(native.skipBy).toHaveBeenCalledWith(-10)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 0, false, true)
  })

  it("saves the place Swift moved to when a skip left an ad", async () => {
    const { playback, native, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(50, true)
    // Swift left an ad that ran to 130 instead of moving the plain 45 seconds to 95.
    native.skipBy.mockResolvedValueOnce(130)
    await playback.skip(45)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 130, false, true)
  })

  it("saves the computed place when Swift does not say where a skip went", async () => {
    const { playback, native, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(50, true)
    native.skipBy.mockResolvedValueOnce(Number.NaN)
    await playback.skip(45)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 95, false, true)
  })

  it("does not save a seek's or a skip's place on the episode that took over meanwhile", async () => {
    for (const move of ["seekTo", "skip"] as const) {
      const { playback, native, deps, state } = setup()
      await playback.playEpisode(episode(), show)
      state(50, true)
      let answer = () => {}
      const pending = new Promise<undefined>((resolve) => {
        answer = () => resolve(undefined)
      })
      native.seekTo.mockReturnValueOnce(pending)
      native.skipBy.mockReturnValueOnce(pending)
      const moving = playback[move](200)
      await playback.playEpisode(episode({ id: "e2" }), show)
      answer()
      await moving
      const saved = deps.savePlayback.mock.calls.map(([id]) => id)
      expect(saved).not.toContain("e2")
    }
  })

  it("marks played when it plays to the end", async () => {
    const { playback, deps, handlers } = setup()
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackEnded?.({
      episodeId: "e1",
      position: 600,
      duration: 600,
      played: true,
    })
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 600, true, true)
    expect(playback.getView().isPlaying).toBe(false)
  })

  it("marks played when paused within 5 seconds of the end", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(590, true)
    state(597, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 597, true, true)
  })

  it("saves a move made while paused (lock screen, headphones, chapter buttons)", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(100, true)
    state(100, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 100, false, true)
    state(400, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 400, false, true)
    expect(deps.savePlayback).toHaveBeenCalledTimes(2)
  })

  it("does not save a pause that stayed within a second of the saved place", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(100, true)
    state(100, false)
    state(100.8, false)
    state(99.2, false)
    expect(deps.savePlayback).toHaveBeenCalledTimes(1)
  })

  it("does not save the place Swift first reports for a loaded episode", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode({ positionSeconds: 100 }), show)
    // Swift may start after an intro, or somewhere else than the library says: nothing is
    // saved until the listener plays or moves the episode.
    state(130, false)
    expect(deps.savePlayback).not.toHaveBeenCalled()
    state(131.5, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 131.5, false, true)
  })

  it("keeps an episode that an outro skip ended played, though the player stopped at the outro", async () => {
    const { playback, deps, handlers, state } = setup()
    await playback.playEpisode(episode(), show)
    state(560, true)
    // The outro skip pauses at the outro's start and ends the episode; Swift then reports the
    // end, and the pause at the outro after it. That place is not a move of the listener's.
    handlers.onPlaybackEnded?.({
      episodeId: "e1",
      position: 600,
      duration: 600,
      played: true,
    })
    state(600, false)
    state(570, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 600, true, true)
    // Once it plays again, a move made while paused is saved as usual.
    state(0, true)
    state(0, false)
    state(300, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 300, false, true)
  })

  it("keeps an episode that an outro skip ended played when the next one starts", async () => {
    const { playback, deps, handlers, state } = setup()
    await playback.playEpisode(episode(), show)
    state(470, true)
    handlers.onPlaybackEnded?.({
      episodeId: "e1",
      position: 600,
      duration: 600,
      played: true,
    })
    state(470, false)
    await playback.playEpisode(episode({ id: "e2" }), show)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 600, true, true)
  })

  it("asks for the saved place and the way to play at once, before the sound", async () => {
    const { playback, native, deps } = setup()
    let answer: (saved: StoredEpisode | null) => void = () => {}
    deps.getEpisode.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve
      }),
    )
    deps.playThroughDownload.mockReturnValueOnce(true)
    const played = playback.playEpisode(episode(), show)
    await vi.waitFor(() =>
      expect(deps.playThroughDownload).toHaveBeenCalledTimes(1),
    )
    expect(native.load).not.toHaveBeenCalled()
    answer(episode({ positionSeconds: 50 }))
    await played
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ savedPosition: 50, playThroughDownload: true }),
    )
  })

  it("does not save again the place a seek has just saved", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(50, true)
    state(50, false)
    await playback.seekTo(200)
    state(200, false)
    expect(deps.savePlayback).toHaveBeenCalledTimes(2)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 200, false, true)
  })

  it("does not save while the stream is only buffering", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(30, true)
    state(30, false, { isBuffering: true })
    expect(deps.savePlayback).not.toHaveBeenCalled()
  })

  it("keeps playing when saving fails", async () => {
    const { playback, deps, state } = setup()
    const report = vi.fn()
    const failing = createPlayback({
      ...deps,
      savePlayback: () => Promise.reject(new Error("disk full")),
      report,
    })
    await failing.playEpisode(episode(), show)
    state(30, true)
    state(40, false)
    await vi.waitFor(() => expect(report).toHaveBeenCalled())
    expect(playback.getView().error).toBeNull()
  })
})

describe("native events", () => {
  it("follows the native state", async () => {
    const { playback, state } = setup()
    await playback.playEpisode(episode(), show)
    state(12, true, { rate: 1.5, duration: 700 })
    expect(playback.getView()).toMatchObject({
      loaded: true,
      position: 12,
      duration: 700,
      isPlaying: true,
      rate: 1.5,
    })
  })

  it("ignores state from another episode", async () => {
    const { playback, state } = setup()
    await playback.playEpisode(episode(), show)
    state(99, true, { episodeId: "other" })
    expect(playback.getView().position).toBe(0)
  })

  it("shows an error from the player and clears it when playing again", async () => {
    const { playback, handlers, state } = setup()
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackError?.({ episodeId: "e1", message: "Server said 404." })
    expect(playback.getView().error).toBe("Server said 404.")
    state(1, true)
    expect(playback.getView().error).toBeNull()
  })

  it("tells subscribers about each change", async () => {
    const { playback, state } = setup()
    const listener = vi.fn()
    const unsubscribe = playback.subscribe(listener)
    await playback.playEpisode(episode(), show)
    const count = listener.mock.calls.length
    state(3, true)
    expect(listener.mock.calls.length).toBe(count + 1)
    unsubscribe()
    state(4, true)
    expect(listener.mock.calls.length).toBe(count + 1)
  })
})

describe("controls", () => {
  it("toggles between play and pause", async () => {
    const { playback, native, state } = setup()
    await playback.playEpisode(episode(), show)
    state(1, true)
    await playback.togglePlayPause()
    expect(native.pause).toHaveBeenCalled()
    state(1, false)
    await playback.togglePlayPause()
    expect(native.play).toHaveBeenCalled()
  })

  it("a tap while the stream is loading pauses it", async () => {
    const { playback, native, state } = setup()
    await playback.playEpisode(episode(), show)
    state(0, false, { isBuffering: true })
    expect(playback.getView()).toMatchObject({
      loaded: true,
      isPlaying: false,
      isBuffering: true,
    })
    await playback.togglePlayPause()
    expect(native.pause).toHaveBeenCalledTimes(1)
    expect(native.play).not.toHaveBeenCalled()
  })

  it("a tap during the start check lets the episode start", async () => {
    const { playback, native, state } = setup()
    await playback.playEpisode(episode(), show)
    state(0, false, { isBuffering: true, checkingStart: true })
    await playback.togglePlayPause()
    expect(native.play).toHaveBeenCalledTimes(1)
    expect(native.pause).not.toHaveBeenCalled()
  })

  it("a tap in the first moments of a new episode still loads it", async () => {
    const { playback, native } = setup()
    await playback.playEpisode(episode(), show)
    expect(playback.getView()).toMatchObject({
      loaded: false,
      isBuffering: true,
    })
    await playback.togglePlayPause()
    expect(native.load).toHaveBeenCalledTimes(2)
    expect(native.pause).not.toHaveBeenCalled()
  })

  it("play never pauses, also while the stream is loading", async () => {
    const { playback, native, state } = setup()
    await playback.playEpisode(episode(), show)
    state(0, false, { isBuffering: true })
    await playback.play()
    expect(native.play).toHaveBeenCalledTimes(1)
    expect(native.pause).not.toHaveBeenCalled()
    state(1, true)
    await playback.play()
    expect(native.play).toHaveBeenCalledTimes(1)
    expect(native.pause).not.toHaveBeenCalled()
  })

  it("play loads an episode that was only remembered", async () => {
    const last = episode({ positionSeconds: 200, lastPlayedAt: 5 })
    const { playback, native } = setup(last)
    await playback.restoreLast()
    await playback.play()
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ episodeId: "e1", savedPosition: 200 }),
    )
  })

  it("sets the speed to the one the player reports", async () => {
    const { playback, native } = setup()
    native.setRate.mockResolvedValueOnce(1.3)
    await playback.setRate(1.26)
    expect(native.setRate).toHaveBeenCalledWith(1.3)
    expect(playback.getView().rate).toBe(1.3)
  })
})

describe("restoreLast", () => {
  it("shows the last played episode without loading it", async () => {
    const last = episode({ positionSeconds: 200, lastPlayedAt: 5 })
    const { playback, native } = setup(last)
    await playback.restoreLast()
    expect(playback.getView()).toMatchObject({
      episode: last,
      show,
      loaded: false,
      position: 200,
      isPlaying: false,
    })
    expect(native.load).not.toHaveBeenCalled()
    expect(showsMiniPlayer(playback.getView().episode, null)).toBe(true)
  })

  it("loads it when play is pressed", async () => {
    const last = episode({ positionSeconds: 200, lastPlayedAt: 5 })
    const { playback, native } = setup(last)
    await playback.restoreLast()
    await playback.togglePlayPause()
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ episodeId: "e1", savedPosition: 200 }),
    )
  })

  it("shows nothing when nothing was played", async () => {
    const { playback } = setup(null)
    await playback.restoreLast()
    expect(playback.getView().episode).toBeNull()
  })

  it("shows the speed the player really has", async () => {
    const last = episode({ positionSeconds: 200, lastPlayedAt: 5 })
    const { playback, native } = setup(last)
    Object.assign(native, {
      getPlaybackState: vi.fn(() =>
        Promise.resolve({
          position: 0,
          isPlaying: false,
          isBuffering: false,
          rate: 1.5,
        }),
      ),
    })
    await playback.restoreLast()
    expect(playback.getView().rate).toBe(1.5)
  })

  it("knows the listener's speed, also when nothing was played", async () => {
    const { playback, native } = setup(null)
    Object.assign(native, {
      getPlaybackState: vi.fn(() =>
        Promise.resolve({
          position: 0,
          isPlaying: false,
          isBuffering: false,
          rate: 1.5,
          listenerSpeed: 1.5,
        }),
      ),
    })
    await playback.restoreLast()
    expect(playback.getView()).toMatchObject({
      episode: null,
      listenerSpeed: 1.5,
    })
  })

  it("restores the episode when the player cannot tell its speed", async () => {
    const last = episode({ positionSeconds: 200, lastPlayedAt: 5 })
    const { playback, native } = setup(last)
    Object.assign(native, {
      getPlaybackState: vi.fn(() => Promise.reject(new Error("not ready"))),
    })
    await playback.restoreLast()
    expect(playback.getView()).toMatchObject({ episode: last, rate: 1 })
  })

  it("does not replace an episode that is already loaded", async () => {
    const { playback } = setup(episode({ id: "old" }))
    await playback.playEpisode(episode(), show)
    await playback.restoreLast()
    expect(playback.getView().episode?.id).toBe("e1")
  })
})

describe("marking the loaded episode", () => {
  it("keeps played through the player's next save", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(30, true)
    await playback.episodesMarked(["e1"], true)
    state(31, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 31, true, true)
  })

  it("unplayed goes back to the start and is saved as unplayed", async () => {
    const { playback, native, deps, state } = setup()
    await playback.playEpisode(episode({ played: true }), show)
    state(590, true)
    await playback.episodesMarked(["e1"], true)
    await playback.episodesMarked(["e1"], false)
    expect(native.seekTo).toHaveBeenCalledWith(0)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 0, false, true)
    state(1, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 1, false, true)
  })

  it("ignores other episodes", async () => {
    const { playback, native, state, deps } = setup()
    await playback.playEpisode(episode(), show)
    state(10, true)
    await playback.episodesMarked(["other"], false)
    expect(native.seekTo).not.toHaveBeenCalled()
    state(11, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 11, false, true)
  })
})

// Swift puts the episode that was playing back on top of Up Next when another one is started.
describe("starting another episode while one plays", () => {
  const other = episode({ id: "e2", guid: "g2" })

  it("leaves one marked as played out of Up Next", async () => {
    const { playback, native, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(30, true)
    await playback.episodesMarked(["e1"], true)
    await playback.playEpisode(other, show)
    expect(deps.leaveUpNext).toHaveBeenCalledExactlyOnceWith("e1")
    expect(deps.leaveUpNext).toHaveBeenCalledAfter(native.load)
  })

  it("leaves one with only its last seconds left out of it too", async () => {
    const { playback, deps, state } = setup()
    deps.playedWithin.mockReturnValue(30)
    await playback.playEpisode(episode(), show)
    state(580, true)
    await playback.playEpisode(other, show)
    expect(deps.leaveUpNext).toHaveBeenCalledExactlyOnceWith("e1")
  })

  it("keeps one that is not heard to its end there", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(30, true)
    await playback.playEpisode(other, show)
    expect(deps.leaveUpNext).not.toHaveBeenCalled()
  })

  it("leaves a heard one there that had stopped: it was put there to be heard again", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(599, true)
    state(599, false)
    await playback.playEpisode(other, show)
    expect(deps.leaveUpNext).not.toHaveBeenCalled()
  })

  it("goes on when Up Next can't be changed", async () => {
    const { playback, deps, state } = setup()
    deps.leaveUpNext.mockRejectedValue(new Error("no queue"))
    await playback.playEpisode(episode(), show)
    state(30, true)
    await playback.episodesMarked(["e1"], true)
    await playback.playEpisode(other, show)
    expect(playback.getView()).toMatchObject({ episode: other, error: null })
  })
})

describe("a followed preview", () => {
  const preview = episode({
    id: "preview:f#g1",
    guid: "g1",
    showId: "preview:f",
  })

  it("saves its place to the library episode with the same guid", async () => {
    const { playback, deps, handlers } = setup()
    await playback.playEpisode(preview, show)
    handlers.onPlaybackState?.({
      episodeId: "preview:f#g1",
      position: 77,
      duration: 600,
      isPlaying: true,
      isBuffering: false,
      rate: 1,
    })
    playback.adoptLibrary(
      [
        episode({ id: "lib2", guid: "g2" }),
        episode({ id: "lib1", guid: "g1" }),
      ],
      show,
    )
    expect(playback.getView().episode?.id).toBe("lib1")
    expect(deps.savePlayback).toHaveBeenCalledWith("lib1", 77, false, true)
    // The native player still calls it by the preview id, and the view keeps following.
    handlers.onPlaybackState?.({
      episodeId: "preview:f#g1",
      position: 80,
      duration: 600,
      isPlaying: true,
      isBuffering: false,
      rate: 1,
    })
    expect(playback.getView().position).toBe(80)
  })

  it("still names the preview id that Swift's chapters and skip notes use", async () => {
    const { playback } = setup()
    await playback.playEpisode(preview, show)
    playback.adoptLibrary([episode({ id: "lib1", guid: "g1" })], show)
    const view = playback.getView()
    expect(view.nativeId).toBe("preview:f#g1")
    expect(nativeIdFor(view, "lib1")).toBe("preview:f#g1")
    expect(nativeIdFor(view, "other")).toBe("other")
  })

  it("leaves a library episode alone", async () => {
    const { playback } = setup()
    await playback.playEpisode(episode(), show)
    playback.adoptLibrary([episode({ id: "lib1" })], show)
    expect(playback.getView().episode?.id).toBe("e1")
  })
})

describe("seeking before the first Play", () => {
  it("stores the place and starts there on load", async () => {
    const { playback, native, deps } = setup(episode({ positionSeconds: 10 }))
    await playback.restoreLast()
    await playback.seekTo(200)
    await playback.skip(15)
    expect(playback.getView().position).toBe(215)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 215, false, true)
    expect(native.seekTo).not.toHaveBeenCalled()
    await playback.togglePlayPause()
    expect(native.load).toHaveBeenCalledWith(
      expect.objectContaining({ savedPosition: 215 }),
    )
  })
})

describe("a renamed episode", () => {
  it("shows its new title", async () => {
    const { playback, deps } = setup()
    await playback.playEpisode(episode(), show)
    deps.getEpisode.mockResolvedValue(episode({ title: "Renamed" }))
    await playback.refreshEpisode()
    expect(playback.getView().episode?.title).toBe("Renamed")
  })

  it("knows that it was saved or archived meanwhile, for the mini player's menu", async () => {
    const { playback, deps } = setup()
    await playback.playEpisode(episode(), show)
    deps.getEpisode.mockResolvedValue(
      episode({ starredAt: 1_700_000_000_000, archived: true }),
    )
    await playback.refreshEpisode()
    expect(playback.getView().episode).toMatchObject({
      starredAt: 1_700_000_000_000,
      archived: true,
    })
    deps.getEpisode.mockResolvedValue(episode())
    await playback.refreshEpisode()
    expect(playback.getView().episode).toMatchObject({
      starredAt: null,
      archived: false,
    })
  })

  it("keeps an episode played that the Apple Podcasts sync marked while it was paused", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(300, false)
    deps.getEpisode.mockResolvedValue(episode({ played: true }))
    await playback.refreshEpisode()
    expect(playback.getView().episode?.played).toBe(true)
    deps.getEpisode.mockResolvedValue(episode({ id: "e2" }))
    await playback.playEpisode(episode({ id: "e2" }), show)
    const saves = deps.savePlayback.mock.calls.filter(([id]) => id === "e1")
    expect(saves.at(-1)?.[2]).toBe(true)
  })

  it("does not mark an episode played while the listener is listening to it", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(300, true)
    deps.getEpisode.mockResolvedValue(episode({ played: true }))
    await playback.refreshEpisode()
    expect(playback.getView().episode?.played).toBe(false)
    state(301, false)
    expect(deps.savePlayback).toHaveBeenLastCalledWith("e1", 301, false, true)
  })

  it("shows the show's new ad choices while the episode is loaded", async () => {
    const { playback, deps } = setup()
    await playback.playEpisode(episode(), show)
    deps.getShow.mockResolvedValue({
      ...show,
      settings: { ...DEFAULT_SHOW_SETTINGS, skipAds: false },
    })
    await playback.refreshEpisode()
    expect(playback.getView().show?.settings.skipAds).toBe(false)
    expect(playback.getView().episode?.title).toBe("Episode one")
  })

  it("leaves the player's show alone when the show is gone", async () => {
    const { playback, deps } = setup()
    await playback.playEpisode(episode(), show)
    deps.getShow.mockResolvedValue(null)
    await playback.refreshEpisode()
    expect(playback.getView().show?.id).toBe("s1")
  })
})

// MARK: Telling the lists

describe("shouldNotifyListen", () => {
  const before = { episodeId: "e1", position: 61, played: false }

  it("tells the lists when they were told nothing yet", () => {
    expect(shouldNotifyListen(null, before, true)).toBe(true)
  })

  it("stays quiet for a timed save inside the same minute", () => {
    const after = { ...before, position: 119.9 }
    expect(shouldNotifyListen(before, after, true)).toBe(false)
  })

  it("tells the lists when a timed save crosses a whole minute", () => {
    expect(shouldNotifyListen(before, { ...before, position: 120 }, true)).toBe(
      true,
    )
    // A step back over a minute (a seek the timer saw first) counts too.
    expect(shouldNotifyListen(before, { ...before, position: 59 }, true)).toBe(
      true,
    )
  })

  it("always tells the lists after a save that is not a timed one", () => {
    const after = { ...before, position: 62 }
    expect(shouldNotifyListen(before, after, false)).toBe(true)
  })

  it("tells the lists when an episode leaves the start", () => {
    const atStart = { ...before, position: 0 }
    expect(
      shouldNotifyListen(atStart, { ...atStart, position: 15 }, true),
    ).toBe(true)
    expect(shouldNotifyListen(atStart, { ...atStart, position: 0 }, true)).toBe(
      false,
    )
  })

  it("tells the lists when the episode or the played mark changes", () => {
    expect(
      shouldNotifyListen(before, { ...before, episodeId: "e2" }, true),
    ).toBe(true)
    expect(shouldNotifyListen(before, { ...before, played: true }, true)).toBe(
      true,
    )
  })

  it("tells the lists when a position is not a number", () => {
    expect(
      shouldNotifyListen(before, { ...before, position: Number.NaN }, true),
    ).toBe(true)
  })
})

describe("saving the place without making every list load again", () => {
  /** A player on the fake clock, so the 15 second saves really come from the 15 second timer. */
  function onFakeClock() {
    const made = setup()
    const playback = createPlayback({
      ...made.deps,
      setInterval: (callback, ms) => setInterval(callback, ms),
      clearInterval: (handle) =>
        clearInterval(handle as ReturnType<typeof setInterval>),
    })
    /** Plays, and lets the timer save at each of these positions, 15 seconds apart. */
    const playThrough = async (positions: number[]) => {
      await playback.playEpisode(episode(), show)
      made.state(0, true)
      for (const position of positions) {
        made.state(position, true)
        vi.advanceTimersByTime(15_000)
      }
    }
    const saved = () => made.deps.savePlayback.mock.calls
    return { ...made, playback, playThrough, saved }
  }

  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("a timed save inside the same minute does not notify the library", async () => {
    const { playThrough, saved } = onFakeClock()
    await playThrough([15, 30, 45])
    // The place is still saved every 15 seconds. Only the first one tells the lists.
    expect(saved().map(([, position]) => position)).toEqual([15, 30, 45])
    expect(saved().map(([, , , notify]) => notify)).toEqual([
      true,
      false,
      false,
    ])
  })

  it("a timed save that crosses a whole minute notifies", async () => {
    const { playThrough, saved } = onFakeClock()
    await playThrough([30, 59, 61, 90, 121])
    expect(saved().map(([, , , notify]) => notify)).toEqual([
      true,
      false,
      true,
      false,
      true,
    ])
  })

  it("keeps saving the place every 15 seconds while the episode buffers", async () => {
    const { playThrough, saved, state } = onFakeClock()
    await playThrough([15])
    state(20, false, { isBuffering: true })
    vi.advanceTimersByTime(15_000)
    vi.advanceTimersByTime(15_000)
    expect(saved().map(([, position]) => position)).toEqual([15, 20, 20])
  })

  it("saves the place once when the player fails", async () => {
    const { playback, handlers, saved, state } = onFakeClock()
    await playback.playEpisode(episode(), show)
    state(42, true)
    handlers.onPlaybackError?.({ episodeId: "e1", message: "Lost the stream." })
    expect(saved().map(([, position]) => position)).toEqual([42])
  })

  it("saves nothing when the episode fails before it has loaded", async () => {
    const { playback, handlers, saved } = onFakeClock()
    await playback.playEpisode(episode({ played: true }), show)
    handlers.onPlaybackError?.({ episodeId: "e1", message: "No network." })
    expect(saved()).toEqual([])
  })

  it("saves the place of an episode that Up Next started by itself", async () => {
    const { playback, deps, handlers, saved } = onFakeClock()
    deps.getEpisode.mockResolvedValue(
      episode({ id: "e2", positionSeconds: 90 }),
    )
    await playback.playEpisode(episode(), show)
    handlers.onPlaybackAdvanced?.({ episodeId: "e2" })
    await vi.waitFor(() => expect(playback.getView().episode?.id).toBe("e2"))
    expect(saved().map(([id, position]) => [id, position])).toEqual([
      ["e2", 90],
    ])
  })

  it("a save after a pause notifies", async () => {
    const { playThrough, saved, state } = onFakeClock()
    await playThrough([15, 30])
    state(31, false)
    expect(saved().map(([, , , notify]) => notify)).toEqual([true, false, true])
  })

  it("a timed save that starts an episode from its beginning notifies", async () => {
    const { playback, saved, state } = onFakeClock()
    await playback.playEpisode(episode(), show)
    state(0, true)
    state(0, false)
    state(0, true)
    state(15, true)
    vi.advanceTimersByTime(15_000)
    state(30, true)
    vi.advanceTimersByTime(15_000)
    expect(saved().map(([, position, , notify]) => [position, notify])).toEqual(
      [
        [0, true],
        [15, true],
        [30, false],
      ],
    )
  })

  it("a save after a seek or a skip notifies", async () => {
    const { playback, playThrough, saved } = onFakeClock()
    await playThrough([15, 30])
    await playback.seekTo(33)
    await playback.skip(10)
    expect(saved().map(([, , , notify]) => notify)).toEqual([
      true,
      false,
      true,
      true,
    ])
  })

  it("a save after a change of episode notifies", async () => {
    const { playback, playThrough, saved, state } = onFakeClock()
    await playThrough([15, 30])
    // The old episode's place is saved as the new one loads.
    await playback.playEpisode(episode({ id: "e2" }), show)
    state(0, true, { episodeId: "e2" })
    state(15, true, { episodeId: "e2" })
    vi.advanceTimersByTime(15_000)
    expect(saved().map(([id, , , notify]) => [id, notify])).toEqual([
      ["e1", true],
      ["e1", false],
      ["e1", true],
      ["e2", true],
    ])
  })

  it("a timed save after a change of played notifies", async () => {
    const { playback, playThrough, saved } = onFakeClock()
    await playThrough([15, 30])
    await playback.episodesMarked(["e1"], true)
    vi.advanceTimersByTime(15_000)
    expect(saved().map(([, , played, notify]) => [played, notify])).toEqual([
      [false, true],
      [false, false],
      [true, true],
    ])
  })
})
