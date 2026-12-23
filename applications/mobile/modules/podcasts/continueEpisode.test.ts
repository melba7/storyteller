// LOFI-FORK: tests for what the Home Screen widget is told about episodes (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import { continueEpisode } from "./continueEpisode"
import type { WidgetItem } from "./index"
import type { PlayerView } from "./playback"

let told: WidgetItem[] = []
let watch: (view: PlayerView) => void

/** The player with an episode of a show, as far as the widget looks at it. */
function view(id: string, isPlaying: boolean, imageUrl: string | null = null) {
  return {
    episode: { id, title: `Episode ${id}`, imageUrl },
    show: { title: "The show", imageUrl: "https://pod.example/show.jpg" },
    isPlaying,
  } as PlayerView
}

beforeEach(() => {
  told = []
  watch = continueEpisode({
    keepForWidget(item) {
      told.push(item)
      return Promise.resolve()
    },
  })
})

describe("the episode in the widget", () => {
  it("is told when it starts to play, with the link that plays it on", () => {
    watch(view("7", true, "https://pod.example/7.jpg"))
    expect(told).toEqual([
      {
        kind: "episode",
        title: "Episode 7",
        by: "The show",
        link: "storyteller://continue?episode=7",
        cover: "https://pod.example/7.jpg",
        episodeId: "7",
        playing: true,
      },
    ])
  })

  it("is not told again at every change of the player", () => {
    watch(view("7", true))
    watch(view("7", true))
    watch(view("7", false))
    expect(told).toHaveLength(1)
    // Played again, perhaps after a book: it is what played last again.
    watch(view("7", true))
    expect(told).toHaveLength(2)
  })

  it("is told once when the app only remembers it, and as not playing", () => {
    watch(view("7", false))
    watch(view("7", false))
    expect(told.map(({ playing }) => playing)).toEqual([false])
    watch(view("7", true))
    expect(told.map(({ playing }) => playing)).toEqual([false, true])
  })

  it("is not told of a heard episode that the app only remembers, but of one that plays again", () => {
    const heard = (isPlaying: boolean) => {
      const { episode, ...rest } = view("7", isPlaying)
      return { ...rest, episode: { ...episode!, played: true } }
    }
    watch(heard(false))
    expect(told).toEqual([])
    watch(heard(true))
    expect(told.map(({ playing }) => playing)).toEqual([true])
  })

  it("follows Up Next, and shows the show's cover when it has none", () => {
    watch(view("7", true))
    watch(view("8", true))
    expect(told.map(({ episodeId }) => episodeId)).toEqual(["7", "8"])
    expect(told[1]?.cover).toBe("https://pod.example/show.jpg")
  })

  it("is nothing without an episode, or for one of a show not followed", () => {
    watch({ ...view("7", true), episode: null })
    watch(view("preview:7", true))
    expect(told).toEqual([])
  })
})
