// LOFI-FORK: Profile's page Sounds: the atmosphere under readaloud books (see FORK.md).
import { Smartphone } from "lucide-react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { LofiAtmosphereControls } from "@/lofi/LofiAtmosphereControls"
import { useLofiAtmosphere } from "@/lofi/useLofiAtmosphere"
import { EmptyState } from "@/podcasts/EmptyState"

import { SettingsPage } from "./SettingsPage"
import { SoundsFolder } from "./SoundsFolder"
import { SwitchRow } from "./rows"

export function SoundsPage() {
  const atmosphere = useLofiAtmosphere(2000)
  const { status } = atmosphere
  if (!atmosphere.available) {
    return (
      <SettingsPage title="Sounds">
        <EmptyState icon={Smartphone} title="Sounds need the iOS app" />
      </SettingsPage>
    )
  }
  return (
    <SettingsPage title="Sounds">
      <LofiAtmosphereControls
        atmosphere={atmosphere}
        footer="Quiet sounds of each scene under the narration of readalouds: rain, a fire, the sea. They only follow what you have heard, so they never give away what comes next."
      />
      {status ? (
        <>
          <GroupedSection>
            <SwitchRow
              title="Sounds While Reading"
              line="Without the narration they follow the pages"
              on={status.followsReading}
              disabled={!status.atmosphere.enabled}
              onChange={(on) => void atmosphere.setFollowsReading(on)}
            />
            {status.atmosphere.pausesAvailable ? (
              <SwitchRow
                title="Short Pauses at Big Scene Changes"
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
          <SoundsFolder atmosphere={atmosphere} status={status} />
        </>
      ) : null}
    </SettingsPage>
  )
}
