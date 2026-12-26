// LOFI-FORK: the sheet with a book's atmosphere sounds, and the sound check behind one of its rows
// (see FORK.md).
import { useState } from "react"

import { GroupedRow } from "@/apple-look/GroupedList"
import { HalfSheet } from "@/apple-look/player/HalfSheet"

import { LofiAtmosphereControls } from "./LofiAtmosphereControls"
import { LofiSoundCheck } from "./LofiSoundCheck"
import { SceneSoundsSheetRow } from "./SceneSounds"
import { useLofiAtmosphere } from "./useLofiAtmosphere"

/** Often enough for "what plays now" to follow the scene. */
const POLL_MS = 1500

export function SoundsSheet() {
  const atmosphere = useLofiAtmosphere(POLL_MS)
  const [checking, setChecking] = useState(false)
  if (checking) {
    // Going back ends a check that runs, and puts the narration back where it was.
    return (
      <HalfSheet title="Sound Check" onBack={() => setChecking(false)}>
        <LofiSoundCheck atmosphere={atmosphere} />
      </HalfSheet>
    )
  }
  return (
    <HalfSheet title="Sounds">
      <LofiAtmosphereControls atmosphere={atmosphere} ofBook>
        <SceneSoundsSheetRow bookId={atmosphere.status?.book?.id ?? null} />
        <GroupedRow
          title="Sound Check"
          subtitle="Listen to a few spots and say how they sound"
          onPress={() => setChecking(true)}
        />
      </LofiAtmosphereControls>
    </HalfSheet>
  )
}
