// LOFI-FORK: the sounds the Sounds sheet lists, each with Stop or Play (see FORK.md).
import { soundName } from "@/modules/lofi-score/status"

export type PlayingSound = {
  /** The sound's name in the engine, to stop it or play it again. */
  sound: string
  /** What the listener reads: "Rain", "A fire". */
  name: string
  /** Stopped in this book: it plays again only when the listener says so. */
  stopped: boolean
}

/** What plays now, then what the listener stopped in this book, each sound once. */
export function playingSounds(atmosphere: {
  playingSounds?: string[]
  stoppedSounds?: string[]
}): PlayingSound[] {
  const stopped = new Set(atmosphere.stoppedSounds ?? [])
  const playing = (atmosphere.playingSounds ?? []).filter(
    (sound) => !stopped.has(sound),
  )
  return [
    ...playing.map((sound) => row(sound, false)),
    ...[...stopped].map((sound) => row(sound, true)),
  ]
}

function row(sound: string, stopped: boolean): PlayingSound {
  const name = soundName(sound)
  return { sound, name: name.charAt(0).toUpperCase() + name.slice(1), stopped }
}
