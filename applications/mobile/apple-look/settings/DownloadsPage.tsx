// LOFI-FORK: Profile's page Downloads (see FORK.md).
import { GroupedSection } from "@/apple-look/GroupedList"
import { formatStorage } from "@/modules/podcasts/downloads"
import { shortLength } from "@/modules/podcasts/lengths"
import { RIDE_CHOICES } from "@/modules/podcasts/ready"
import { useStorageUsed } from "@/podcasts/useDownloads"
import { updateRideMinutes, useRideMinutes } from "@/podcasts/useRide"

import { SettingsPage } from "./SettingsPage"
import { FactRow, MenuRow, SwitchRow } from "./rows"
import { useAutomaticSettings, useWifiOnly } from "./useDownloadSettings"

export function DownloadsPage() {
  const storage = useStorageUsed()
  const rideMinutes = useRideMinutes()
  const { wifiOnly, setWifiOnly } = useWifiOnly()
  const { automatic, change } = useAutomaticSettings()
  return (
    <SettingsPage title="Downloads">
      <GroupedSection>
        <FactRow
          title="Storage Used"
          value={storage === null ? undefined : formatStorage(storage)}
        />
      </GroupedSection>
      <GroupedSection
        title="Mobile Data"
        footer="Without Wi-Fi Only, the episode you play and the next 2 in Up Next also download on mobile data. Your Mac's copies come for the next 3."
      >
        <SwitchRow
          title="Download Only on Wi-Fi"
          on={wifiOnly}
          onChange={setWifiOnly}
        />
        <SwitchRow
          title="Take Your Mac's Copies"
          on={automatic?.copiesOnMobileData ?? null}
          onChange={(on) => change({ copiesOnMobileData: on })}
        />
      </GroupedSection>
      <GroupedSection
        title="Automatic"
        footer="New episodes come on Wi-Fi, for each show the newest 2 you haven't started."
      >
        <SwitchRow
          title="Download New Episodes"
          on={automatic?.downloadNew ?? null}
          onChange={(on) => change({ downloadNew: on })}
        />
        <SwitchRow
          title="Delete Played Downloads"
          line="A day after you played them"
          on={automatic?.deletePlayed ?? null}
          onChange={(on) => change({ deletePlayed: on })}
        />
      </GroupedSection>
      <GroupedSection
        title="Fill for My Ride"
        footer="Saves your next episodes until this much listening is on the phone."
      >
        <MenuRow
          title="Ride Length"
          value={rideMinutes}
          choices={RIDE_CHOICES}
          label={(minutes) => shortLength(minutes * 60)}
          onChoose={updateRideMinutes}
        />
      </GroupedSection>
    </SettingsPage>
  )
}
