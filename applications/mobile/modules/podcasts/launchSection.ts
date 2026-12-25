// LOFI-FORK: which section the app opens in (see FORK.md).
//
// A plain open (the icon, no link) lands on Podcasts' New tab, once per launch. A link or a
// notification tap goes where it says; a shared file is left to the Books side. The router asks
// `launchPath` for the first screen before it draws anything (app/+native-intent.tsx), so the app
// starts on New at once.

import { type Continue } from "./continueLink"
import { NEW_HREF } from "./routes"

/** Where a plain open goes: the New tab. */
export const LAUNCH_HREF = NEW_HREF

/** True when the app was opened with no link, or with the bare app link and nothing after it. */
export function opensOnPodcasts(initialUrl: string | null): boolean {
  if (initialUrl === null || initialUrl === "" || initialUrl === "/")
    return true
  return /^[a-z][a-z0-9+.-]*:\/{2,3}$/i.test(initialUrl)
}

let claimed = false

/** True the first time it is called in a launch, false after, so a remount does not redirect. */
export function claimLaunch(): boolean {
  if (claimed) return false
  claimed = true
  return true
}

/**
 * Where the app starts, given the address the router was opened with. A plain open starts on
 * the New tab and claims the launch. A shared file (a path that is no route) is not for the
 * router: Books home at the start, and an empty answer later, which the router skips. The
 * Books side imports the book itself. Anything else, and any link that arrives later, is left
 * as it is.
 */
export function launchPath(path: string, initial: boolean): string {
  if (/^(file|content):\/\//i.test(path)) return initial ? "/" : ""
  if (!initial || !opensOnPodcasts(path)) return path
  claimed = true
  return LAUNCH_HREF
}

let waiting: Continue | null = null

/**
 * Where the app starts when the Home Screen widget opened it: on the page under the player, which
 * the tabs then open over themselves (takeContinue), so closing the player leads somewhere. "/" is
 * Books' Home (apple-look/links.ts).
 */
export function launchToContinue(what: Continue): string {
  claimed = true
  waiting = what
  return "episode" in what ? LAUNCH_HREF : "/"
}

/** What the widget asked for, once. */
export function takeContinue(): Continue | null {
  const what = waiting
  waiting = null
  return what
}

export function resetLaunch(): void {
  claimed = false
  waiting = null
}
