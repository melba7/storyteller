// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Alert, Share } from "react-native"

import { readableError } from "@/modules/podcasts/nativeError"
import type { ShareMessage } from "@/modules/podcasts/share"

/** Opens the share sheet with what `build` says (the Share entry of every menu). */
export async function shareContent(build: () => ShareMessage | null) {
  const content = build()
  if (!content) {
    Alert.alert("Nothing to Share", "This episode has no web address.")
    return
  }
  try {
    await Share.share({ title: content.title, message: content.message })
  } catch (cause) {
    Alert.alert("The Episode Couldn’t Be Shared", readableError(cause))
  }
}
