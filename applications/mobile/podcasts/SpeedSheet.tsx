// LOFI-FORK: the podcast player's speed (see FORK.md).
import { Alert } from "react-native"

import { GroupedRow } from "@/apple-look/GroupedList"
import { HalfSheet } from "@/apple-look/player/HalfSheet"
import { SheetSection } from "@/apple-look/player/SheetSection"
import { SpeedPanel } from "@/apple-look/player/SpeedPanel"
import { Switch } from "@/components/ui/switch"
import { saveShowSettings } from "@/modules/podcasts/dbSettings"
import type { Show } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"

import { useShow } from "./hooks"

/** The speeds the player can play at, and the usual ones. */
const SPEEDS = { min: 0.5, max: 3, step: 0.1, presets: [1, 1.2, 1.5, 1.8, 2] }

/**
 * The speed of what plays, on a sheet over the player. A show in the library can keep a speed for
 * itself, the same one as in its settings.
 */
export function SpeedSheet() {
  const rate = usePlayerValue((v) => v.rate)
  const showId = usePlayerValue((v) => v.show?.id ?? "")
  const show = useShow(showId).data ?? null
  const own = show !== null && show.settings.speed !== null

  function change(speed: number) {
    void player.setRate(speed)
    if (own) keep(show, speed)
  }
  return (
    <HalfSheet title="Speed">
      <SpeedPanel {...SPEEDS} value={rate} onChange={change}>
        {show ? (
          <SheetSection className="mt-0">
            <GroupedRow
              title="Only This Show"
              subtitle={`${show.title} always plays at this speed.`}
              trailing={
                <Switch
                  accessibilityLabel="Only This Show"
                  checked={own}
                  onCheckedChange={(on) => keep(show, on ? rate : null)}
                />
              }
            />
          </SheetSection>
        ) : null}
      </SpeedPanel>
    </HalfSheet>
  )
}

function keep(show: Show, speed: number | null) {
  saveShowSettings(show.id, { ...show.settings, speed }).catch(
    (cause: unknown) => {
      Alert.alert("Couldn't save the speed", readableError(cause))
    },
  )
}
