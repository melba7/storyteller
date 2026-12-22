// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useEffect, useState } from "react"
import { Alert } from "react-native"

import {
  notificationPermission,
  requestNotificationPermission,
} from "@/modules/podcasts/notificationsNative"

import { SwitchRow } from "./SettingsGroup"

/**
 * The switch for one kind of notification. It asks iOS for permission when it is turned on, and
 * shows on only while iOS still allows notifications: the listener may have turned them off.
 * `needs` says what they are for, as in "To hear about new episodes". `load` and `save` have to
 * be the same functions on every render.
 */
export function NoticeSwitch({
  title,
  body,
  needs,
  load,
  save,
}: {
  title: string
  body: string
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
          "Notifications are off",
          `${needs}, allow notifications for this app in the iOS Settings.`,
        )
        return
      }
      await save(wanted)
    } catch {
      setOn(before)
      Alert.alert("Couldn't save the setting", "Try again in a moment.")
    }
  }

  return (
    <SwitchRow
      title={title}
      body={body}
      checked={on}
      onChange={(value) => void change(value)}
    />
  )
}
