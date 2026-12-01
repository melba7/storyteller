// LOFI-FORK: which section the app opens in (see FORK.md).
//
// A plain open (the icon, no link) lands on Podcasts' New tab, once per launch. A link, a shared file
// or a notification tap goes where it says.

import { NEW_HREF } from "./routes"

/** Where a plain open goes: the New tab. */
export const LAUNCH_HREF = NEW_HREF

/** True when the app was opened with no link, or with the bare app link and nothing after it. */
export function opensOnPodcasts(initialUrl: string | null): boolean {
  if (initialUrl === null || initialUrl === "") return true
  return /^[a-z][a-z0-9+.-]*:\/{2,3}$/i.test(initialUrl)
}

let claimed = false

/** True the first time it is called in a launch, false after, so a remount does not redirect. */
export function claimLaunch(): boolean {
  if (claimed) return false
  claimed = true
  return true
}

export function resetLaunch(): void {
  claimed = false
}
