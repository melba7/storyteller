// LOFI-FORK: the Settings page Downloads (see FORK.md).
import { GroupedSection } from "@/apple-look/GroupedList"
import { formatStorage } from "@/modules/podcasts/downloads"
import { lastTabSegments } from "@/modules/podcasts/lastTab"
import { shortLength } from "@/modules/podcasts/lengths"
import { RIDE_CHOICES } from "@/modules/podcasts/ready"
import { downloadsHref } from "@/modules/podcasts/routes"
import { useStorageUsed } from "@/podcasts/useDownloads"
import { updateRideMinutes, useRideMinutes } from "@/podcasts/useRide"

import { SettingsPage } from "./SettingsPage"
import { LinkRow, MenuRow, SwitchRow } from "./rows"
import { useAutomaticSettings, useWifiOnly } from "./useDownloadSettings"
import { useLeaveSheet } from "./useLeaveSheet"

export function DownloadsPage() {
  const leave = useLeaveSheet()
  const storage = useStorageUsed()
  const rideMinutes = useRideMinutes()
  const { wifiOnly, setWifiOnly } = useWifiOnly()
  const { automatic, change } = useAutomaticSettings()
  return (
    <SettingsPage title="Downloads">
      <GroupedSection>
        <LinkRow
          title="Storage Used"
          value={storage === null ? undefined : formatStorage(storage)}
          onPress={() => leave(downloadsHref(lastTabSegments()))}
        />
      </GroupedSection>
      <GroupedSection
        title="Mobile Data"
        footer="With Wi-Fi only off, what you play and the next 2 in Up Next download on mobile data too."
      >
        <SwitchRow
          title="Download Only on Wi-Fi"
          on={wifiOnly}
          onChange={setWifiOnly}
        />
        <SwitchRow
          title="Copies from Your Mac"
          line="For the next 3 episodes"
          on={automatic?.copiesOnMobileData ?? null}
          onChange={(on) => change({ copiesOnMobileData: on })}
        />
      </GroupedSection>
      <GroupedSection title="Automatic">
        <SwitchRow
          title="Download New Episodes"
          line="On Wi-Fi, the newest 2 of each show"
          on={automatic?.downloadNew ?? null}
          onChange={(on) => change({ downloadNew: on })}
        />
        <SwitchRow
          title="Delete Played Downloads"
          line="After a day"
          on={automatic?.deletePlayed ?? null}
          onChange={(on) => change({ deletePlayed: on })}
        />
      </GroupedSection>
      <GroupedSection
        title="Fill for My Ride"
        footer="Downloads your next episodes until there is enough to listen to."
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
