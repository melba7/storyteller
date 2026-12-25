// LOFI-FORK: what the Settings page Downloads reads and saves (see FORK.md).
import { useEffect, useState } from "react"

import {
  type AutomaticSettings,
  DEFAULT_SETTINGS,
} from "@/modules/podcasts/automatic"
import { lookAheadInUpNext } from "@/modules/podcasts/automaticRun"
import {
  loadSettings,
  saveSettings,
} from "@/modules/podcasts/automaticSettings"
import { getWifiOnly, setWifiOnly } from "@/modules/podcasts/downloadsNative"

/** "Download only on Wi-Fi": null until it is read. After a failure it is what is saved. */
export function useWifiOnly() {
  const [wifiOnly, setWifi] = useState<boolean | null>(null)

  useEffect(() => {
    let live = true
    getWifiOnly().then(
      (value) => {
        if (live) setWifi(value)
      },
      () => {
        if (live) setWifi(false)
      },
    )
    return () => {
      live = false
    }
  }, [])

  function change(on: boolean) {
    const before = wifiOnly
    setWifi(on)
    setWifiOnly(on).catch(() => {
      getWifiOnly().then(setWifi, () => setWifi(before))
    })
  }

  return { wifiOnly, setWifiOnly: change }
}

/** What the app downloads and deletes by itself: null until it is read. */
export function useAutomaticSettings() {
  const [automatic, setAutomatic] = useState<AutomaticSettings | null>(null)

  useEffect(() => {
    let live = true
    loadSettings().then((value) => {
      if (live) setAutomatic(value)
    })
    return () => {
      live = false
    }
  }, [])

  function change(patch: Partial<AutomaticSettings>) {
    const before = automatic ?? DEFAULT_SETTINGS
    const next = { ...before, ...patch }
    setAutomatic(next)
    // After a failure the switches show what is saved, not what was tapped. The Mac's copies
    // switch is told to the phone at once, so Up Next is looked at with the new value (the look
    // reads what was just saved and never throws).
    saveSettings(next)
      .then(() =>
        patch.copiesOnMobileData === undefined
          ? undefined
          : lookAheadInUpNext(),
      )
      .catch(() => {
        loadSettings().then(setAutomatic, () => setAutomatic(before))
      })
  }

  return { automatic, change }
}
