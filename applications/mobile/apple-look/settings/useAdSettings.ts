// LOFI-FORK: the four ad switches, for Settings and its page Ad Skipping (see FORK.md).
import { useFocusEffect } from "expo-router"
import { useCallback, useEffect, useState } from "react"

import {
  getAdSkipSettings,
  setAdSkipSettings,
} from "@/modules/podcasts/adsNative"
import { type AdSkipSettings } from "@/modules/podcasts/index"

/**
 * Swift keeps them, so the player skips with no JavaScript running. They are null until they are
 * read, so that no tap can write defaults over what is saved. A read that fails is tried again
 * after a few seconds.
 */
export function useAdSettings() {
  const [settings, setSettings] = useState<AdSkipSettings | null>(null)
  const [attempt, setAttempt] = useState(0)

  useFocusEffect(
    useCallback(() => {
      let live = true
      let retry: ReturnType<typeof setTimeout> | null = null
      getAdSkipSettings().then(
        (value) => {
          if (live) setSettings(value)
        },
        () => {
          if (live) retry = setTimeout(() => setAttempt(attempt + 1), 3000)
        },
      )
      return () => {
        live = false
        if (retry !== null) clearTimeout(retry)
      }
    }, [attempt]),
  )

  function change(patch: Partial<AdSkipSettings>) {
    if (settings === null) return
    const next = { ...settings, ...patch }
    setSettings(next)
    // After a failure the switches show what is saved, not what was tapped.
    setAdSkipSettings(next).catch(() => {
      getAdSkipSettings().then(setSettings, () => setSettings(null))
    })
  }

  return { settings, change }
}

/** Whether a kind of notification is on, read again when the page comes back to the front. */
export function useSwitchState(load: () => Promise<boolean>): boolean | null {
  const [on, setOn] = useState<boolean | null>(null)
  const [read, setRead] = useState(0)
  useFocusEffect(useCallback(() => setRead((n) => n + 1), []))
  useEffect(() => {
    let live = true
    load().then(
      (value) => {
        if (live) setOn(value)
      },
      () => {},
    )
    return () => {
      live = false
    }
  }, [load, read])
  return on
}
