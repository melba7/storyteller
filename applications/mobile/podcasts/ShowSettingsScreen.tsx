// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useTheme } from "expo-router"
import { CircleAlert, Podcast } from "lucide-react-native"
import { useEffect, useRef } from "react"
import { Alert, View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { Halves, useStandingFold } from "@/apple-look/Halves"
import { ToneProvider } from "@/apple-look/Tone"
import { SettingsPage } from "@/apple-look/settings/SettingsPage"
import { MenuRow, StepperRow, SwitchRow } from "@/apple-look/settings/rows"
import { type Rgb } from "@/apple-look/tone"
import { useCoverColors } from "@/apple-look/useCoverColors"
import { Text } from "@/components/ui/text"
import { saveShowSettings } from "@/modules/podcasts/dbSettings"
import type { Show } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { speedLabel } from "@/modules/podcasts/playbackRules"
import { PLAIN_PAGE } from "@/modules/podcasts/showPage"
import {
  type AfterPlayed,
  type AutoUpNext,
  KEEP_NEWEST,
  SKIP_MAX,
  SKIP_STEP,
  type ShowSettings,
  UNPLAYED_DAYS,
  afterDaysLabel,
  afterPlayedLabel,
  followLabel,
  keepNewestLabel,
  shortSkipLabel,
  skipLabel,
  upNextLabel,
} from "@/modules/podcasts/showSettings"
import {
  BOOST_CHOICES,
  type BoostStrength,
  TRIM_CHOICES,
  type TrimStrength,
  boostLabel,
  trimLabel,
} from "@/modules/podcasts/sound"

import { Artwork } from "./Artwork"
import { EmptyState } from "./EmptyState"
import { TRY_AGAIN, useLibraryAction } from "./ListState"
import { RowsSkeleton } from "./RowsSkeleton"
import { ShowPane } from "./ShowHeader"
import { useEpisodes, useShow } from "./hooks"
import { useArtworkColor } from "./useArtworkColor"
import { useBarOverPicture } from "./useBarOverPicture"

const TITLE = "Show Settings"
const SPEEDS: readonly (number | null)[] = [
  null,
  ...[0.8, 1, 1.2, 1.5, 1.7, 2, 2.5, 3],
]
const BOOSTS: readonly (BoostStrength | null)[] = [null, ...BOOST_CHOICES]
const TRIMS: readonly (TrimStrength | null)[] = [null, ...TRIM_CHOICES]
const FOLLOW = [null, true, false] as const
const AFTER_PLAYED: readonly AfterPlayed[] = ["never", "now", "day", "week"]
const UP_NEXT: readonly AutoUpNext[] = ["off", "top", "bottom"]
const DAYS: readonly (number | null)[] = [null, ...UNPLAYED_DAYS]
const KEEP: readonly (number | null)[] = [null, ...KEEP_NEWEST]

/**
 * One show's own settings: playback, new episodes, ads and archiving. On the open phone the show
 * stands at their left as on its own page, in dark mode with its colour on both halves.
 */
export function ShowSettingsScreen({ id }: { id: string }) {
  const show = useShow(id)
  const toLibrary = useLibraryAction()
  if (show.loading) {
    return (
      <SettingsPage inTab title={TITLE}>
        <RowsSkeleton place="group" />
      </SettingsPage>
    )
  }
  if (!show.data) {
    return (
      <SettingsPage inTab title={TITLE}>
        <EmptyState
          icon={show.error ? CircleAlert : Podcast}
          {...(show.error
            ? { tone: "error" as const, action: TRY_AGAIN }
            : { action: toLibrary })}
          title={show.error ? "This Show Didn’t Open" : "Show Not Found"}
          body={show.error ?? "This show isn’t in your library."}
        />
      </SettingsPage>
    )
  }
  return <Settings show={show.data} />
}

function Settings({ show }: { show: Show }) {
  const { settings } = show
  const { dark } = useTheme()
  const beside = useStandingFold() !== null
  const colors = useCoverColors(show.imageUrl, useArtworkColor(show))
  const page = colors?.page ?? PLAIN_PAGE
  // The settings as last asked for, until the library has read them back: a second change
  // before that builds on the first instead of undoing it.
  const pending = useRef<ShowSettings | null>(null)
  useEffect(() => {
    if (JSON.stringify(pending.current) === JSON.stringify(settings))
      pending.current = null
  }, [settings])

  const change = (patch: Partial<ShowSettings>) => {
    const next = { ...(pending.current ?? settings), ...patch }
    pending.current = next
    saveShowSettings(show.id, next).catch((cause: unknown) => {
      pending.current = null
      console.warn("Couldn't save the show's settings", cause)
      Alert.alert("The Setting Couldn’t Be Saved", readableError(cause))
    })
  }

  return (
    <ToneProvider cover={dark && beside ? page : null}>
      <Halves left={<ShowBesideSettings show={show} page={page} />}>
        <SettingsPage inTab title={TITLE}>
          {beside ? null : <WhichShow show={show} />}
          <GroupedSection
            title="Playback"
            footer="Default is what is chosen in the player and in Settings. Volume Boost and Trim Silence work in downloaded episodes."
          >
            <StepperRow
              title="Skip Intro"
              value={settings.skipIntro}
              text={shortSkipLabel(settings.skipIntro)}
              said={skipLabel(settings.skipIntro)}
              min={0}
              max={SKIP_MAX}
              step={SKIP_STEP}
              onChange={(skipIntro) => change({ skipIntro })}
            />
            <StepperRow
              title="Skip Outro"
              value={settings.skipOutro}
              text={shortSkipLabel(settings.skipOutro)}
              said={skipLabel(settings.skipOutro)}
              min={0}
              max={SKIP_MAX}
              step={SKIP_STEP}
              onChange={(skipOutro) => change({ skipOutro })}
            />
            <MenuRow
              title="Speed"
              value={settings.speed}
              choices={SPEEDS}
              label={(speed) =>
                speed === null ? "Default" : speedLabel(speed)
              }
              onChoose={(speed) => change({ speed })}
            />
            <MenuRow
              title="Volume Boost"
              value={settings.voiceBoost}
              choices={BOOSTS}
              label={(boost) =>
                boost === null ? "Default" : boostLabel(boost)
              }
              onChoose={(voiceBoost) => change({ voiceBoost })}
            />
            <MenuRow
              title="Trim Silence"
              value={settings.trimSilence}
              choices={TRIMS}
              label={(trim) => (trim === null ? "Default" : trimLabel(trim))}
              onChoose={(trimSilence) => change({ trimSilence })}
            />
          </GroupedSection>
          <GroupedSection
            title="New Episodes"
            footer="They only download while Download New Episodes is on in Settings too."
          >
            <SwitchRow
              title="Download"
              on={settings.autoDownload}
              onChange={(autoDownload) => change({ autoDownload })}
            />
            <MenuRow
              title="Add to Up Next"
              value={settings.autoUpNext}
              choices={UP_NEXT}
              label={upNextLabel}
              onChoose={(autoUpNext) => change({ autoUpNext })}
            />
            <SwitchRow
              title="Notify Me"
              on={settings.notify}
              onChange={(notify) => change({ notify })}
            />
          </GroupedSection>
          {/* The same words as in Settings, under Ad Skipping. */}
          <GroupedSection title="Skip">
            <MenuRow
              title="Sponsor Ads"
              value={settings.skipAds}
              choices={FOLLOW}
              label={followLabel}
              onChoose={(skipAds) => change({ skipAds })}
            />
            <MenuRow
              title="The Hosts’ Own Plugs"
              value={settings.skipPlugs}
              choices={FOLLOW}
              label={followLabel}
              onChoose={(skipPlugs) => change({ skipPlugs })}
            />
          </GroupedSection>
          <GroupedSection
            title="Archive"
            footer="Archiving removes the download. The episode being played or in Up Next stays."
          >
            <MenuRow
              title="After Playing"
              value={settings.archiveAfterPlayed}
              choices={AFTER_PLAYED}
              label={afterPlayedLabel}
              onChoose={(archiveAfterPlayed) => change({ archiveAfterPlayed })}
            />
            <MenuRow
              title="When Not Played"
              value={settings.archiveAfterDays}
              choices={DAYS}
              label={afterDaysLabel}
              onChoose={(archiveAfterDays) => change({ archiveAfterDays })}
            />
            <MenuRow
              title="Keep Only"
              value={settings.keepNewest}
              choices={KEEP}
              label={keepNewestLabel}
              onChoose={(keepNewest) => change({ keepNewest })}
            />
          </GroupedSection>
        </SettingsPage>
      </Halves>
    </ToneProvider>
  )
}

/** The show whose settings these are, where it does not stand beside them. */
function WhichShow({ show }: { show: Show }) {
  return (
    <View className="flex-row items-center gap-3 pt-5">
      <Artwork uri={show.imageUrl} size={56} />
      <Text variant="heading" className="flex-1" numberOfLines={2}>
        {show.title}
      </Text>
    </View>
  )
}

/** On the open phone the show stays where it was on its own page, and only the list gives way. */
function ShowBesideSettings({ show, page }: { show: Show; page: Rgb }) {
  const episodes = useEpisodes(show.id)
  const { barHeight } = useBarOverPicture()
  return (
    <ShowPane
      show={show}
      page={page}
      problem={null}
      episodes={episodes.data}
      barHeight={barHeight}
      inSettings
    />
  )
}
