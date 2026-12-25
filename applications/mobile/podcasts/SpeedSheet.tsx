// LOFI-FORK: the podcast player's speed (see FORK.md).
import { GroupedRow } from "@/apple-look/GroupedList"
import { HalfSheet } from "@/apple-look/player/HalfSheet"
import { SheetSection } from "@/apple-look/player/SheetSection"
import { SpeedPanel } from "@/apple-look/player/SpeedPanel"
import { Switch } from "@/components/ui/switch"

import { SPEEDS, usePlayerSpeed } from "./usePlayerSpeed"

/** All speeds, on a sheet over the player. The usual ones are in the menu of its button as well. */
export function SpeedSheet() {
  const { rate, show, own, change, keepForShow } = usePlayerSpeed()
  return (
    <HalfSheet title="Speed">
      <SpeedPanel {...SPEEDS} value={rate} onChange={change}>
        {show ? (
          <SheetSection className="mt-0">
            <GroupedRow
              title="Only This Show"
              subtitle={`${show.title} keeps this speed`}
              trailing={
                <Switch
                  accessibilityLabel="Only This Show"
                  checked={own}
                  onCheckedChange={keepForShow}
                />
              }
            />
          </SheetSection>
        ) : null}
      </SpeedPanel>
    </HalfSheet>
  )
}
