// LOFI-FORK: what the menu of the speed offers in both players (see docs/POLISH-DESIGN.md, FORK.md).
// Pure, so it is tested without a phone.
import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"

import { menuSection } from "./sideMenu"
import { speedWord } from "./speedSteps"

export interface SpeedMenuNow {
  /** The usual speeds, the slowest first. */
  usual: readonly number[]
  present: number
  /** Whether the show keeps this speed for itself, or null where there is no such choice. */
  only: boolean | null
}

export interface SpeedMenuDoes {
  change: (speed: number) => void
  /** Turns "Only This Show" round. */
  only: () => void
  /** Opens the sheet, which has all speeds. */
  other: () => void
}

/** The player hands on its speed with crumbs: 1.2000000476837158. */
const isSame = (one: number, other: number) => Math.abs(one - other) < 0.005

const SPEED = "speed "

/** The usual speeds with a check at the present one. Another one stands among them in its place. */
export function speedEntries({
  usual,
  present,
  only,
}: SpeedMenuNow): TapMenuEntry[] {
  const speeds = usual.some((speed) => isSame(speed, present))
    ? usual
    : [...usual, present].sort((one, other) => one - other)
  return [
    menuSection(
      "speeds",
      speeds.map((speed) => ({
        id: `${SPEED}${Number(speed.toFixed(2))}`,
        title: speedWord(speed),
        ...(isSame(speed, present) ? { on: true } : {}),
      })),
    ),
    menuSection("others", [
      ...(only === null
        ? []
        : [
            {
              id: "only",
              title: "Only This Show",
              ...(only ? { on: true } : {}),
            },
          ]),
      { id: "other", title: "Other Speed…" },
    ]),
  ]
}

export function chooseSpeed(id: string, does: SpeedMenuDoes) {
  if (id === "only") does.only()
  else if (id === "other") does.other()
  else if (id.startsWith(SPEED)) does.change(Number(id.slice(SPEED.length)))
}
