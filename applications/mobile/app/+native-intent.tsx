// LOFI-FORK: the app starts on Podcasts' New tab on a plain open (see FORK.md).
import { launchPath } from "@/modules/podcasts/launchSection"

/**
 * Expo Router asks this for the first screen before it draws anything, and again for every
 * link that arrives while the app is open. A plain open starts on the New tab at once.
 */
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string
  initial: boolean
}): string {
  return launchPath(path, initial)
}
