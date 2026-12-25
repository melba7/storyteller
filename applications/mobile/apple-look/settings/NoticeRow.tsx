// LOFI-FORK: the switch for one kind of notification (see FORK.md).
import { useEffect, useState } from "react"
import { Alert, Linking } from "react-native"

import {
  notificationPermission,
  requestNotificationPermission,
} from "@/modules/podcasts/notificationsNative"

import { SwitchRow } from "./rows"

/**
 * It asks iOS for permission when it is turned on, and shows on only while iOS still allows
 * notifications: the listener may have turned them off. `needs` says what they are for, as in "To
 * hear about new episodes". `load` and `save` have to be the same functions on every render.
 */
export function NoticeRow({
  title,
  line,
  needs,
  load,
  save,
}: {
  title: string
  line: string
  needs: string
  load: () => Promise<boolean>
  save: (on: boolean) => Promise<void>
}) {
  const [on, setOn] = useState<boolean | null>(null)

  useEffect(() => {
    let live = true
    Promise.all([load(), notificationPermission()]).then(
      ([saved, permission]) => {
        if (live) setOn(saved && permission === "granted")
      },
      () => {
        if (live) setOn(false)
      },
    )
    return () => {
      live = false
    }
  }, [load])

  async function change(wanted: boolean) {
    const before = on
    setOn(wanted)
    try {
      if (wanted && !(await requestNotificationPermission())) {
        setOn(before)
        Alert.alert(
          "Notifications Are Off",
          `${needs}, allow notifications for this app in the iOS Settings.`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Open Settings",
              onPress: () => void Linking.openSettings(),
            },
          ],
        )
        return
      }
      await save(wanted)
    } catch {
      setOn(before)
      Alert.alert("The Setting Couldn’t Be Saved", "Try again in a moment.")
    }
  }

  return (
    <SwitchRow
      title={title}
      line={line}
      on={on}
      onChange={(value) => void change(value)}
    />
  )
}
