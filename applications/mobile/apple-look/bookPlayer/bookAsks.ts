// LOFI-FORK: what one has just asked the books' player for (see FORK.md).
//
// The buttons answer at the tap: play turns before the sound is awake (headphones take some
// tenths of a second), and quick skips add up. What really sounds is `isPlaying` in the store;
// the rest of the app goes by that. useBookAsks.ts wires this to the player and the store.

/** The buttons believe a player that says nothing for no longer than this. */
const ASKED_MS = 3000

export interface BookPlayer {
  play(automaticRewind: boolean): Promise<void>
  pause(): Promise<void>
  seekBy(seconds: number): Promise<void>
}

export function createBookAsks(player: BookPlayer) {
  /** Should it play? Null when the player has answered. */
  let asked: boolean | null = null
  let late: ReturnType<typeof setTimeout> | undefined
  /** The play that is under way. It first goes back a little, and only then sounds. */
  let starting: Promise<void> | null = null
  let skipping = false
  let more = 0
  const listeners = new Set<() => void>()

  function set(next: boolean | null) {
    clearTimeout(late)
    if (next !== null) late = setTimeout(() => set(null), ASKED_MS)
    if (asked === next) return
    asked = next
    for (const listener of listeners) listener()
  }

  function play(automaticRewind: boolean) {
    set(true)
    const mine = player
      .play(automaticRewind)
      .catch(() => {
        if (starting === mine && asked === true) set(null)
      })
      .finally(() => {
        if (starting === mine) starting = null
      })
    starting = mine
  }

  function pause() {
    set(false)
    const before = starting
    starting = null
    player.pause().catch(() => {})
    // A pause in the middle of that play ends nothing: the play sounds after it.
    void before?.then(() => {
      if (starting === null) player.pause().catch(() => {})
    })
  }

  async function skip(seconds: number) {
    more += seconds
    if (skipping) return
    skipping = true
    try {
      while (more !== 0) {
        const by = more
        more = 0
        await player.seekBy(by)
      }
    } catch {
      more = 0
    } finally {
      skipping = false
    }
  }

  return {
    get: () => asked,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** The player says whether it plays. While it wakes up it says no first. */
    told(isPlaying: boolean) {
      if (asked === isPlaying) set(null)
    },
    /** Another book, or none: what was asked for was not for this one. */
    forget: () => set(null),
    play,
    pause,
    skip: (seconds: number) => void skip(seconds),
  }
}
