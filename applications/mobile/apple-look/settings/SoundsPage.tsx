// LOFI-FORK: the Settings page Sounds: the atmosphere under readaloud books (see FORK.md).
import { Smartphone } from "lucide-react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { LofiAtmosphereControls } from "@/lofi/LofiAtmosphereControls"
import { useLofiAtmosphere } from "@/lofi/useLofiAtmosphere"
import { EmptyState } from "@/podcasts/EmptyState"

import { SceneSoundsBooks } from "./SceneSoundsBooks"
import { SettingsPage } from "./SettingsPage"
import { SoundsFolder } from "./SoundsFolder"
import { SwitchRow } from "./rows"

export function SoundsPage() {
  const atmosphere = useLofiAtmosphere(2000)
  const { status } = atmosphere
  if (!atmosphere.available) {
    return (
      <SettingsPage title="Sounds">
        <EmptyState icon={Smartphone} title="Sounds Need the iOS App" />
      </SettingsPage>
    )
  }
  return (
    <SettingsPage title="Sounds">
      <LofiAtmosphereControls atmosphere={atmosphere} className="mt-7" />
      {status ? (
        <>
          <GroupedSection footer="The sounds follow only what you have heard, so they never give away what comes next.">
            <SwitchRow
              title="Sounds While Reading"
              line="Without the narration they follow the pages"
              on={status.followsReading}
              disabled={!status.atmosphere.enabled}
              onChange={(on) => void atmosphere.setFollowsReading(on)}
            />
            {status.atmosphere.pausesAvailable ? (
              <SwitchRow
                title="Pauses at Big Scenes"
                line="The narrator waits while the sound swells"
                on={status.atmosphere.pausesEnabled}
                disabled={!status.atmosphere.enabled}
                onChange={(on) => void atmosphere.setPauses(on)}
              />
            ) : null}
            <SwitchRow
              title="One-Off Sounds"
              line="A knock or a clap of thunder, rare and quiet"
              on={status.atmosphere.oneShotsEnabled}
              disabled={!status.atmosphere.enabled}
              onChange={(on) => void atmosphere.setOneShots(on)}
            />
          </GroupedSection>
          <SceneSoundsBooks status={status} />
          <SoundsFolder atmosphere={atmosphere} status={status} />
        </>
      ) : null}
    </SettingsPage>
  )
}
