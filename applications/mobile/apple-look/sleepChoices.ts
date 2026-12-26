// LOFI-FORK: what the sleep timers offer, a book's and on the sheet of both (see FORK.md).
import { CHIP } from "./player/chip"

export type SleepTime = {
  id: string
  /** What stands on its button, such as "5 min". */
  title: string
  /** What VoiceOver says, and a menu. */
  label: string
  ms: number
}

/** The minutes on the sheet of both sleep timers, in two rows of four. */
export const SLEEP_SHEET_MINUTES = [5, 10, 15, 30, 45, 60, 90, 120] as const

/** What stands on their buttons. VoiceOver says "5 minutes". */
export const minutesWord = (minutes: number) => `${minutes} min`

/** The widest of them, "120 min", in the size it is written in. */
const WIDEST = 54

/** The least width of a button with minutes, so that its words stand on it whole. */
export const minutesRoom = (fontScale: number) =>
  Math.ceil(WIDEST * Math.min(CHIP.maxScale, fontScale)) + 2 * CHIP.sides

/** The times of the sleep timer, shortest first. `dev` adds two short ones for tests. */
export function bookSleepTimes(dev: boolean): SleepTime[] {
  const test = dev
    ? [5, 30].map((seconds) => ({
        id: `${seconds}-sec`,
        title: `${seconds}s`,
        label: `${seconds} seconds`,
        ms: seconds * 1000,
      }))
    : []
  return [
    ...test,
    ...SLEEP_SHEET_MINUTES.map((minutes) => ({
      id: `${minutes}-min`,
      title: minutesWord(minutes),
      label: `${minutes} minutes`,
      ms: minutes * 60 * 1000,
    })),
  ]
}

/** "12:05", or "1:02:05" from an hour on. */
export function sleepClock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds))
  const two = (value: number) => String(value).padStart(2, "0")
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const rest = two(whole % 60)
  return hours > 0 ? `${hours}:${two(minutes)}:${rest}` : `${minutes}:${rest}`
}

/** The same for VoiceOver: "12 minutes", "40 seconds". */
export function sleepSpoken(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds))
  if (whole < 60) return whole === 1 ? "1 second" : `${whole} seconds`
  const minutes = Math.round(whole / 60)
  return minutes === 1 ? "1 minute" : `${minutes} minutes`
}
