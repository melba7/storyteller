// LOFI-FORK: what the Books player's sleep timer offers (see FORK.md).

/** A choice of the menu; `ms` is left out for "Off". */
export type SleepChoice = { id: string; title: string; ms?: number }

/** Shortest first and "Off" last, as in the podcast player. `dev` adds two short test times. */
export function bookSleepChoices(dev: boolean): SleepChoice[] {
  const test = dev
    ? [5, 30].map((seconds) => ({
        id: `${seconds}-sec`,
        title: `${seconds} sec`,
        ms: seconds * 1000,
      }))
    : []
  return [
    ...test,
    ...[5, 10, 15, 30, 45, 60, 90, 120].map((minutes) => ({
      id: `${minutes}-min`,
      title: `${minutes} min`,
      ms: minutes * 60 * 1000,
    })),
    { id: "off", title: "Off" },
  ]
}
