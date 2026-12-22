// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { ChartBar } from "lucide-react-native"
import { useEffect, useState } from "react"
import { ScrollView } from "react-native"

import { Text } from "@/components/ui/text"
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
import { Podcasts } from "@/modules/podcasts/index"
import { RIDE_CHOICES } from "@/modules/podcasts/ready"
import { ACCOUNT_AD_RESULTS_HREF, pushOnce } from "@/modules/podcasts/routes"

import { AdSkipSwitches } from "./AdSkipSwitches"
import { AddAudioFilesRow } from "./AddAudioFilesRow"
import { AppearanceSection } from "./AppearanceSection"
import { AppleSyncStatus } from "./AppleSyncStatus"
import { NotifyRow, SkipNoticeRow } from "./NotifyRow"
import { OpmlSection } from "./OpmlSection"
import { Choices, PlaybackSection } from "./PlaybackSection"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { LinkRow, SettingsGroup, SwitchRow } from "./SettingsGroup"
import { SkipLogRow } from "./SkipLogRow"
import { StatsCard } from "./StatsCard"
import { useBarWord } from "./useBarWord"
import { usePageFrame } from "./usePageFrame"
import { useStatusBarStyle } from "./usePodcastsTheme"
import { updateRideMinutes, useRideMinutes } from "./useRide"

/**
 * Profile, the account sheet: your stats, then the settings in titled cards. Downloads,
 * History and Bookmarks are Library's rows now.
 */
export function Profile() {
  const statusBarStyle = useStatusBarStyle()
  const router = useRouter()
  const { left, right } = usePageFrame()
  const barWord = useBarWord()
  const [wifiOnly, setWifi] = useState<boolean | null>(null)
  const rideMinutes = useRideMinutes()
  const [automatic, setAutomatic] = useState<AutomaticSettings | null>(null)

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

  useEffect(() => {
    let live = true
    loadSettings().then((value) => {
      if (live) setAutomatic(value)
    })
    return () => {
      live = false
    }
  }, [])

  function changeAutomatic(patch: Partial<AutomaticSettings>) {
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

  function change(on: boolean) {
    const before = wifiOnly
    setWifi(on)
    setWifiOnly(on).catch(() => {
      getWifiOnly().then(setWifi, () => setWifi(before))
    })
  }

  return (
    <>
      {Podcasts === null ? (
        <BelowBar>
          <Text className="text-muted-foreground px-8 py-12 text-center">
            Downloads need the iOS app.
          </Text>
        </BelowBar>
      ) : (
        <ScrollView
          className="bg-background flex-1"
          contentContainerClassName="pb-8"
          contentContainerStyle={{ paddingLeft: left, paddingRight: right }}
          contentInsetAdjustmentBehavior="automatic"
        >
          <StatsCard />
          <SettingsGroup title="Downloads">
            <SwitchRow
              title="Download only on Wi-Fi"
              body="Off: the episode you play and the next 2 in Up Next also download on mobile data, one at a time. The next 2 wait in Low Data Mode."
              checked={wifiOnly}
              onChange={change}
            />
            <SwitchRow
              title="Download new episodes"
              body="New episodes of the shows you follow download by themselves, on Wi-Fi only. Each show keeps its newest 2 you haven't started."
              checked={automatic?.downloadNew ?? null}
              onChange={(on) => changeAutomatic({ downloadNew: on })}
            />
            <SwitchRow
              title="Delete played downloads after a day"
              body="A download is removed a day after you played it."
              checked={automatic?.deletePlayed ?? null}
              onChange={(on) => changeAutomatic({ deletePlayed: on })}
            />
            <SwitchRow
              title="Take your Mac's copies on mobile data"
              body="On mobile data the phone takes the Mac's copy of your next 3 episodes. On Wi-Fi it takes more."
              checked={automatic?.copiesOnMobileData ?? null}
              onChange={(on) => changeAutomatic({ copiesOnMobileData: on })}
            />
            <Choices
              title="Ride length"
              body="Fill for My Ride saves your next episodes until this much listening is on the phone."
              choices={RIDE_CHOICES}
              selected={rideMinutes}
              label={(minutes) => `${minutes} min`}
              onChoose={updateRideMinutes}
            />
            <NotifyRow />
          </SettingsGroup>
          <PlaybackSection />
          <AppearanceSection />
          <SettingsGroup title="Your files">
            <AddAudioFilesRow />
          </SettingsGroup>
          <SettingsGroup title="OPML">
            <OpmlSection />
          </SettingsGroup>
          <SettingsGroup title="Apple Podcasts">
            <AppleSyncStatus />
          </SettingsGroup>
          <SettingsGroup title="Ad skipping">
            <AdSkipSwitches />
            <SkipNoticeRow />
            <LinkRow
              icon={ChartBar}
              title="Ad skipping results"
              body="What your phone skipped, show by show, and what your Mac taught it."
              label="Ad skipping results"
              onPress={() => pushOnce(router, ACCOUNT_AD_RESULTS_HREF)}
            />
            <SkipLogRow />
          </SettingsGroup>
        </ScrollView>
      )}
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar
        large
        title="Profile"
        right={
          <Stack.Toolbar.Button
            {...barWord("Done", "checkmark")}
            accessibilityLabel="Done"
            onPress={() => router.dismiss()}
          />
        }
      />
    </>
  )
}
