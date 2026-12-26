// LOFI-FORK: what the menu of the sleep timer offers in both players (see docs/POLISH-DESIGN.md,
// FORK.md). Pure, so it is tested without a phone.
import {
  SLEEP_EXTRA_MINUTES,
  SLEEP_PRESET_MINUTES,
} from "@/modules/podcasts/sleepTimer"
import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"

import { menuSection } from "./sideMenu"

export interface SleepMenuNow {
  /** A timer runs. */
  on: boolean
  /** Minutes count down, so there can be more of them. */
  adds: boolean
  /** The end of the chapter and of the episode, where there are such. */
  ends: readonly { id: string; title: string; chosen: boolean }[]
  /** The minutes that were chosen, while they count down. */
  minutes: number | null
}

export interface SleepMenuDoes {
  off: () => void
  add: () => void
  end: (id: string) => void
  minutes: (count: number) => void
  /** Opens the sheet, which has a field for any number of minutes. */
  other: () => void
}

const END = "end "
const MINUTES = "minutes "

const title = (count: number) => (count === 1 ? "1 Minute" : `${count} Minutes`)

/**
 * While a timer runs, first what one does with it. Then the ends and the usual minutes with a check
 * at what runs. Minutes of one's own stand among the others in their place while they count down.
 */
export function sleepEntries({
  on,
  adds,
  ends,
  minutes,
}: SleepMenuNow): TapMenuEntry[] {
  const usual: number[] = [...SLEEP_PRESET_MINUTES]
  const times =
    minutes === null || usual.includes(minutes)
      ? usual
      : [...usual, minutes].sort((one, other) => one - other)
  return [
    menuSection("running", [
      ...(on ? [{ id: "off", title: "Turn Off" }] : []),
      ...(on && adds
        ? [{ id: "add", title: `Add ${title(SLEEP_EXTRA_MINUTES)}` }]
        : []),
    ]),
    menuSection(
      "ends",
      ends.map((end) => ({
        id: `${END}${end.id}`,
        title: end.title,
        ...(end.chosen ? { on: true } : {}),
      })),
    ),
    menuSection("minutes", [
      ...times.map((count) => ({
        id: `${MINUTES}${count}`,
        title: title(count),
        ...(count === minutes ? { on: true } : {}),
      })),
      { id: "other", title: "Other Time…" },
    ]),
  ].filter(({ entries }) => entries.length > 0)
}

export function chooseSleep(id: string, does: SleepMenuDoes) {
  if (id === "off") does.off()
  else if (id === "add") does.add()
  else if (id === "other") does.other()
  else if (id.startsWith(END)) does.end(id.slice(END.length))
  else if (id.startsWith(MINUTES))
    does.minutes(Number(id.slice(MINUTES.length)))
}
