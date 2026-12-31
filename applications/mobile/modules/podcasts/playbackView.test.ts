// LOFI-FORK: the podcasts section's player controller (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import type { PodcastsEvents } from "./index"
import type { Show, StoredEpisode } from "./library"
import {
  type NativePlayer,
  type PlaybackDeps,
  createPlayback,
  episodeState,
  shownState,
} from "./playback"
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
    skipBy: vi.fn(() => Promise.resolve()),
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
    getEpisode: vi.fn(() => Promise.resolve<StoredEpisode | null>(null)),
    setInterval: vi.fn((callback: () => void, ms: number) => {
      ticks.push({ callback, ms })
      return ticks.length
    }),
    clearInterval: vi.fn(),
    playedWithin: vi.fn(() => 0),
    playThroughDownload: vi.fn((): Promise<boolean> | boolean => false),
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

describe("a position tick", () => {
  it("keeps the episode and the show the same objects, so screens that read them stay still", async () => {
    const { playback, state } = setup()
    await playback.playEpisode(episode(), show)
    state(1, true)
    const before = playback.getView()
    state(2, true)
    state(3, true)
    const after = playback.getView()
    expect(after.position).toBe(3)
    expect(after).not.toBe(before)
    expect(after.episode).toBe(before.episode)
    expect(after.show).toBe(before.show)
  })

  it("keeps them the same through a pause and a resume too", async () => {
    const { playback, state } = setup()
    await playback.playEpisode(episode(), show)
    const before = playback.getView()
    state(5, false)
    state(6, true)
    expect(playback.getView().episode).toBe(before.episode)
    expect(playback.getView().show).toBe(before.show)
  })
})

describe("the play buttons", () => {
  /** A player whose sound takes its time to wake up, as with headphones. */
  function slow() {
    const it = setup()
    const answers: { yes: () => void; no: (why: Error) => void }[] = []
    const answer = () =>
      new Promise<void>((yes, no) => {
        answers.push({ yes, no })
      })
    it.native.play.mockImplementation(answer)
    it.native.pause.mockImplementation(answer)
    const shown = () => shownState(it.playback.getView())
    return { ...it, answers, shown }
  }

  it("turn at the tap, before the player has answered", async () => {
    const { playback, state, answers, shown } = slow()
    await playback.playEpisode(episode(), show)
    state(5, false)
    const play = playback.togglePlayPause()
    expect(playback.getView().isPlaying).toBe(false)
    expect(shown()).toEqual({ playing: true, buffering: false })
    state(5, true)
    answers[0]?.yes()
    await play
    expect(playback.getView().asked).toBeNull()
    const pause = playback.togglePlayPause()
    expect(shown().playing).toBe(false)
    // A tick from before the pause does not turn it back.
    state(6, true)
    expect(shown().playing).toBe(false)
    state(6, false)
    answers[1]?.yes()
    await pause
    expect(shown()).toEqual({ playing: false, buffering: false })
  })

  it("go back when the player could not", async () => {
    const { playback, state, answers, shown } = slow()
    await playback.playEpisode(episode(), show)
    state(5, false)
    const play = playback.togglePlayPause()
    answers[0]?.no(new Error("No sound"))
    await play
    expect(shown().playing).toBe(false)
    expect(playback.getView()).toMatchObject({ error: "No sound", asked: null })
  })

  it("take a second tap for what they show, and do not start twice", async () => {
    const { playback, native, state, answers, shown } = slow()
    await playback.playEpisode(episode(), show)
    state(5, false)
    const taps = [playback.togglePlayPause(), playback.togglePlayPause()]
    expect(native.play).toHaveBeenCalledOnce()
    expect(native.pause).toHaveBeenCalledOnce()
    expect(shown().playing).toBe(false)
    // The first answer leaves the second one's look alone.
    answers[0]?.yes()
    await taps[0]
    state(5, true)
    expect(shown().playing).toBe(false)
    state(5, false)
    answers[1]?.yes()
    await taps[1]
    expect(shown().playing).toBe(false)
  })

  it("show another episode as loading from the tap on, while it is still read", async () => {
    const { playback, deps, state } = setup()
    await playback.playEpisode(episode(), show)
    state(5, true)
    let read = () => {}
    deps.getEpisode.mockImplementation(
      () =>
        new Promise((resolve) => {
          read = () => resolve(null)
        }),
    )
    const play = playback.playEpisode(episode({ id: "e2" }), show)
    const view = playback.getView()
    expect(view.episode?.id).toBe("e1")
    expect(episodeState(view, "e2")).toBe("buffering")
    expect(episodeState(view, "e1")).toBe("idle")
    // What shows the loaded one keeps to it until the next one is there.
    expect(shownState(view).playing).toBe(true)
    read()
    await play
    expect(playback.getView()).toMatchObject({ asked: null })
    expect(episodeState(playback.getView(), "e2")).toBe("buffering")
  })

  it("believe a silent player for three seconds at most", async () => {
    vi.useFakeTimers()
    try {
      const { playback, state, shown } = slow()
      await playback.playEpisode(episode(), show)
      state(5, false)
      void playback.togglePlayPause()
      vi.advanceTimersByTime(2900)
      expect(shown().playing).toBe(true)
      vi.advanceTimersByTime(200)
      expect(shown().playing).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })
})
