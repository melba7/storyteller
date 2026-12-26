// LOFI-FORK: the row that sends the skip log (see FORK.md).
import { useState } from "react"
import { Alert } from "react-native"

import { readableError } from "@/modules/podcasts/nativeError"
import { shareSkipLog } from "@/modules/podcasts/skipLogNative"

import { ActionRow } from "./rows"

/**
 * Swift notes each ad skip on the phone (the last 500) with how it ended and the words around its
 * edges. The file only leaves the phone when this row is tapped.
 */
export function SkipLogRow() {
  const [busy, setBusy] = useState(false)

  async function send() {
    setBusy(true)
    try {
      if ((await shareSkipLog()) === "empty") {
        Alert.alert("Nothing to Send", "No ad has been skipped yet.")
      }
    } catch (cause) {
      Alert.alert("The Skip Log Couldn’t Be Sent", readableError(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ActionRow
      title="Send Skip Log"
      label="Send the skip log"
      busy={busy}
      onPress={() => void send()}
    />
  )
}
