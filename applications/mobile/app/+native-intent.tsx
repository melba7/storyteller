// LOFI-FORK: the app starts on Podcasts' New tab on a plain open (see FORK.md).
import { halfOfLink, intoTabs } from "@/apple-look/links"
import { showSection } from "@/apple-look/section"
import { readContinueLink } from "@/modules/podcasts/continueLink"
import { launchPath, launchToContinue } from "@/modules/podcasts/launchSection"

/** The address in the tabs, which then show the half that it belongs to. */
function lead(path: string): string {
  const target = intoTabs(path)
  const half = halfOfLink(target)
  if (half) showSection(half)
  return target
}

/**
 * Expo Router asks this for the first screen before it draws anything, and again for every
 * link that arrives while the app is open. A plain open starts on the New tab at once. A tap on the
 * Home Screen widget plays what it shows; the router skips the empty answer.
 */
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string
  initial: boolean
}): string {
  const what = readContinueLink(path)
  if (what === null) return lead(launchPath(path, initial))
  if (initial) return lead(launchToContinue(what))
  void import("@/lofi/continueListening").then(({ continueFromWidget }) => {
    continueFromWidget(what)
  })
  return ""
}
