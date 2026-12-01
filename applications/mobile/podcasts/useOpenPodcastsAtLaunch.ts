// LOFI-FORK: opens the Podcasts section on a plain launch (see FORK.md).
import * as Linking from "expo-linking"
import { useRouter } from "expo-router"
import { useEffect } from "react"

import { claimLaunch, opensOnPodcasts } from "@/modules/podcasts/launchSection"

/**
 * Once per launch, opens Podcasts when the app was opened plainly. An open with a link, a
 * shared file or a notification stays where it was sent.
 */
export function useOpenPodcastsAtLaunch(): void {
  const router = useRouter()
  useEffect(() => {
    if (!claimLaunch()) return
    Linking.getInitialURL()
      .then((url) => {
        if (opensOnPodcasts(url)) router.push("/podcasts")
      })
      .catch(() => {})
    // The launch is claimed only once, so a rerun after the router changes does nothing.
  }, [router])
}
