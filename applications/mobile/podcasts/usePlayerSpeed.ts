// LOFI-FORK: the speed of the podcast that plays, with its menu (see FORK.md).
import { router } from "expo-router"
import { Alert } from "react-native"

import { type SideLook } from "@/apple-look/player/sideMenu"
import { chooseSpeed, speedEntries } from "@/apple-look/player/speedMenu"
import { saveShowSettings } from "@/modules/podcasts/dbSettings"
import type { Show } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { speedWords } from "@/modules/podcasts/playerLook"
import { pushOnce } from "@/modules/podcasts/routes"

import { useShow } from "./hooks"

/** The speeds the player can play at, and the usual ones. */
export const SPEEDS = {
  min: 0.5,
  max: 3,
  step: 0.1,
  presets: [1, 1.2, 1.5, 1.8, 2],
}

/** A show in the library can keep a speed for itself, the same one as in its settings. */
export function usePlayerSpeed() {
  const rate = usePlayerValue((v) => v.rate)
  const showId = usePlayerValue((v) => v.show?.id ?? "")
  const show = useShow(showId).data ?? null
  const own = show !== null && show.settings.speed !== null
  return {
    rate,
    /** Null for a show that is not in the library. */
    show,
    /** The show keeps this speed. */
    own,
    change: (speed: number) => {
      void player.setRate(speed)
      if (own) keep(show, speed)
    },
    keepForShow: (on: boolean) => {
      if (show) keep(show, on ? rate : null)
    },
  }
}

function keep(show: Show, speed: number | null) {
  saveShowSettings(show.id, { ...show.settings, speed }).catch(
    (cause: unknown) => {
      Alert.alert("The Speed Couldn’t Be Saved", readableError(cause))
    },
  )
}

/** What the button of the speed says, in the player and in the long mini player, and its menu. */
export function useSpeedMenu(): SideLook {
  const { rate, show, own, change, keepForShow } = usePlayerSpeed()
  const { text, accessibilityLabel } = speedWords(rate)
  return {
    text,
    label: accessibilityLabel,
    entries: JSON.stringify(
      speedEntries({
        usual: SPEEDS.presets,
        present: rate,
        only: show ? own : null,
      }),
    ),
    onSelect: (id) => {
      chooseSpeed(id, {
        change,
        only: () => keepForShow(!own),
        other: () => pushOnce(router, "/podcasts/speed"),
      })
    },
  }
}
