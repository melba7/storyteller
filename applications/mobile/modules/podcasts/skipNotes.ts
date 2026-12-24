// LOFI-FORK: the podcasts section's skip notes (see FORK.md).
//
// Which note about a skipped ad shows, and for how long. There is one at a time. The ad an
// episode ended with has its note over the next episode, for longer and before that episode's
// own: the listener was taken into another episode and may want to go back.
import { SKIP_NOTE_MS, type SkipNote, noteAfterUndo, skipNote } from "./ads"
import type { AdSkipped, AdUndone, EndAdSkipped } from "./index"

/** How long the note about the ad the episode before ended with stays. */
export const END_NOTE_MS = 10_000

/**
 * It comes back when the app is opened at most this long after the next episode started: the
 * phone was locked, or in a pocket. Swift takes the Undo for that long (`SkipNotice.seconds`).
 */
export const END_NOTE_AGAIN_MS = 60_000

/** The note for an episode that ended with a skipped ad, over the one that plays now. */
export function endNote(event: EndAdSkipped, now: number): SkipNote {
  const { endedId, showTitle, ...skip } = event
  return {
    ...skipNote({ ...skip, end: skip.start + skip.length }, now),
    ended: { episodeId: endedId, showTitle },
  }
}

export type SkipNotes = ReturnType<typeof createSkipNotes>

/** Keeps the note to show. `changed` is called with every change of it. */
export function createSkipNotes(
  changed: () => void,
  now: () => number = Date.now,
) {
  let shown: SkipNote | null = null
  /** The next episode's own note, until the one about the episode before is over. */
  let waiting: SkipNote | null = null
  /** The last note about an episode's end, for when the app is opened. */
  let end: SkipNote | null = null
  let timer: ReturnType<typeof setTimeout> | null = null

  function show(note: SkipNote | null) {
    shown = note
    if (timer !== null) clearTimeout(timer)
    timer =
      note === null
        ? null
        : setTimeout(goOn, note.ended ? END_NOTE_MS : SKIP_NOTE_MS)
    changed()
  }

  /** The note is over: the one that waited has its own time now. */
  function goOn() {
    const next = waiting
    waiting = null
    show(next)
  }

  return {
    get: () => shown,

    skipped(event: AdSkipped) {
      const note = skipNote(event, now())
      if (shown?.ended && shown.episodeId === note.episodeId) waiting = note
      else show(note)
    },

    episodeEnded(event: EndAdSkipped) {
      // The ad the next episode starts with may have been skipped a moment before.
      waiting = shown?.episodeId === event.episodeId ? shown : null
      end = endNote(event, now())
      show(end)
    },

    undone(event: AdUndone) {
      if (
        end?.ended?.episodeId === event.episodeId &&
        end.start === event.start
      ) {
        // The listener is back in the episode before: nothing here is about it.
        end = null
        waiting = null
        if (shown?.ended) show(null)
        return
      }
      waiting = noteAfterUndo(waiting, event)
      if (noteAfterUndo(shown, event) === null) goOn()
    },

    /** The app came to the front: a note about an episode's end is offered again for a while. */
    opened() {
      if (end === null || shown?.ended) return
      if (now() - end.shownAt >= END_NOTE_AGAIN_MS) return
      waiting = shown?.episodeId === end.episodeId ? shown : null
      show(end)
    },

    /** The note's button was pressed and there is nothing more to do with it. */
    close: () => {
      if (shown?.ended) end = null
      goOn()
    },
  }
}
