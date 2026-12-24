import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { skipNoteText, skipNoteWords } from "./ads"
import { createSkipNotes, endNote } from "./skipNotes"

const preRoll = { episodeId: "e2", start: 0, end: 30, length: 30 }
const lastAd = {
  episodeId: "e2",
  endedId: "e1",
  showTitle: "The Rivers",
  start: 1700,
  length: 65,
}

function setup() {
  const changed = vi.fn()
  return { notes: createSkipNotes(changed), changed }
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
})
afterEach(() => {
  vi.useRealTimers()
})

describe("the note after a skip", () => {
  it("shows for six seconds", () => {
    const { notes, changed } = setup()
    notes.skipped(preRoll)
    expect(notes.get()).toMatchObject({ episodeId: "e2", start: 0, length: 30 })
    vi.advanceTimersByTime(5_999)
    expect(notes.get()).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(notes.get()).toBeNull()
    expect(changed).toHaveBeenCalledTimes(2)
  })

  it("makes room for a newer one, which has its own six seconds", () => {
    const { notes } = setup()
    notes.skipped(preRoll)
    vi.advanceTimersByTime(4_000)
    notes.skipped({ episodeId: "e2", start: 300, end: 340, length: 40 })
    vi.advanceTimersByTime(4_000)
    expect(notes.get()?.start).toBe(300)
    vi.advanceTimersByTime(2_000)
    expect(notes.get()).toBeNull()
  })

  it("goes when that skip is undone and stays for another one", () => {
    const { notes } = setup()
    notes.skipped(preRoll)
    notes.undone({ episodeId: "e2", start: 5 })
    expect(notes.get()).not.toBeNull()
    notes.undone({ episodeId: "e2", start: 0 })
    expect(notes.get()).toBeNull()
  })
})

describe("the ad an episode ended with", () => {
  it("is named with its show over the next episode", () => {
    const note = endNote(lastAd, 0)
    expect(note.episodeId).toBe("e2")
    expect(skipNoteWords(note)).toBe("Skipped last ad")
    expect(skipNoteText(note)).toBe("Skipped last ad of The Rivers (1:05)")
    expect(skipNoteText(endNote({ ...lastAd, showTitle: " " }, 0))).toBe(
      "Skipped last ad (1:05)",
    )
    expect(skipNoteText(endNote({ ...lastAd, kind: "promo" }, 0))).toBe(
      "Skipped last promo of The Rivers (1:05)",
    )
    expect(skipNoteText(endNote({ ...lastAd, kind: "credits" }, 0))).toBe(
      "Skipped credits of The Rivers (1:05)",
    )
  })

  it("has its note for ten seconds", () => {
    const { notes } = setup()
    notes.skipped({ episodeId: "e1", start: 1700, end: 1765, length: 65 })
    notes.episodeEnded(lastAd)
    expect(notes.get()?.ended?.episodeId).toBe("e1")
    vi.advanceTimersByTime(9_999)
    expect(notes.get()?.ended?.episodeId).toBe("e1")
    vi.advanceTimersByTime(1)
    expect(notes.get()).toBeNull()
  })

  it.each(["before", "after"])(
    "goes first, and the next episode's own ad (skipped %s it) has its six seconds then",
    (order) => {
      const { notes } = setup()
      if (order === "before") notes.skipped(preRoll)
      notes.episodeEnded(lastAd)
      if (order === "after") notes.skipped(preRoll)
      expect(notes.get()?.ended).toBeDefined()
      vi.advanceTimersByTime(10_000)
      expect(notes.get()).toMatchObject({ episodeId: "e2", start: 0 })
      expect(notes.get()?.ended).toBeUndefined()
      vi.advanceTimersByTime(6_000)
      expect(notes.get()).toBeNull()
    },
  )

  it("does not hold back the note of an episode chosen meanwhile", () => {
    const { notes } = setup()
    notes.episodeEnded(lastAd)
    notes.skipped({ episodeId: "e3", start: 0, end: 30, length: 30 })
    expect(notes.get()?.episodeId).toBe("e3")
  })

  it("takes the next episode's note with it when it is undone", () => {
    const { notes } = setup()
    notes.episodeEnded(lastAd)
    notes.skipped(preRoll)
    notes.undone({ episodeId: "e1", start: 1700 })
    expect(notes.get()).toBeNull()
    vi.advanceTimersByTime(60_000)
    expect(notes.get()).toBeNull()
  })

  it("lets the next note show at once when it can't be undone any more", () => {
    const { notes } = setup()
    notes.episodeEnded(lastAd)
    notes.skipped(preRoll)
    notes.close()
    expect(notes.get()).toMatchObject({ start: 0 })
    notes.opened()
    expect(notes.get()?.ended).toBeUndefined()
  })

  it("is offered again when the app is opened within a minute", () => {
    const { notes } = setup()
    notes.episodeEnded(lastAd)
    vi.advanceTimersByTime(30_000)
    expect(notes.get()).toBeNull()
    notes.opened()
    expect(notes.get()?.ended?.episodeId).toBe("e1")
    vi.advanceTimersByTime(10_000)
    expect(notes.get()).toBeNull()
    vi.advanceTimersByTime(20_000)
    notes.opened()
    expect(notes.get()).toBeNull()
  })

  it("is not offered again once it was undone", () => {
    const { notes } = setup()
    notes.episodeEnded(lastAd)
    vi.advanceTimersByTime(15_000)
    notes.undone({ episodeId: "e1", start: 1700 })
    notes.opened()
    expect(notes.get()).toBeNull()
  })
})
