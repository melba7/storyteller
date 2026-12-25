// LOFI-FORK: Profile's page Playback: podcasts first, then books (see FORK.md).
import { GroupedSection } from "@/apple-look/GroupedList"
import {
  HEADPHONE_NEXT_CHOICES,
  MARK_PLAYED_CHOICES,
  SKIP_CHOICES,
  headphoneNextLabel,
  markPlayedLabel,
  secondsLabel,
} from "@/modules/podcasts/playbackSettings"
import {
  BOOST_CHOICES,
  TRIM_CHOICES,
  boostLabel,
  trimLabel,
} from "@/modules/podcasts/sound"
import {
  updatePlaybackSettings,
  usePlaybackSettings,
} from "@/podcasts/usePlaybackSettings"
import {
  useGetGlobalPreferencesQuery,
  useUpdateGlobalPreferenceMutation,
} from "@/store/localApi"

import { SettingsPage } from "./SettingsPage"
import { MenuRow, StepperRow, SwitchRow } from "./rows"

export function PlaybackPage() {
  const settings = usePlaybackSettings()
  return (
    <SettingsPage title="Playback">
      <GroupedSection
        title="Podcasts"
        footer="Next Chapter skips ahead where an episode has no chapters. The headphones' previous button always skips back."
      >
        <MenuRow
          title="Skip Back"
          value={settings.skipBack}
          choices={SKIP_CHOICES}
          label={secondsLabel}
          onChoose={(skipBack) => updatePlaybackSettings({ skipBack })}
        />
        <MenuRow
          title="Skip Forward"
          value={settings.skipForward}
          choices={SKIP_CHOICES}
          label={secondsLabel}
          onChoose={(skipForward) => updatePlaybackSettings({ skipForward })}
        />
        <MenuRow
          title="Next on Headphones"
          value={settings.headphoneNext}
          choices={HEADPHONE_NEXT_CHOICES}
          label={headphoneNextLabel}
          onChoose={(headphoneNext) =>
            updatePlaybackSettings({ headphoneNext })
          }
        />
        <MenuRow
          title="Mark as Played"
          value={settings.markPlayedWhenLeft}
          choices={MARK_PLAYED_CHOICES}
          label={(seconds) =>
            seconds === 0 ? "At the End" : `${markPlayedLabel(seconds)} Before`
          }
          onChoose={(markPlayedWhenLeft) =>
            updatePlaybackSettings({ markPlayedWhenLeft })
          }
        />
        <SwitchRow
          title="Go Back After a Pause"
          line="3 seconds after 5 minutes, 10 after an hour"
          on={settings.rewindAfterPause}
          onChange={(rewindAfterPause) =>
            updatePlaybackSettings({ rewindAfterPause })
          }
        />
      </GroupedSection>
      <GroupedSection
        title="Voices"
        footer="Volume Boost makes quiet voices louder. Trim Silence cuts long gaps. Both work in downloaded episodes, and a show can have its own."
      >
        <MenuRow
          title="Volume Boost"
          value={settings.voiceBoost}
          choices={BOOST_CHOICES}
          label={boostLabel}
          onChoose={(voiceBoost) => updatePlaybackSettings({ voiceBoost })}
        />
        <MenuRow
          title="Trim Silence"
          value={settings.trimSilence}
          choices={TRIM_CHOICES}
          label={trimLabel}
          onChoose={(trimSilence) => updatePlaybackSettings({ trimSilence })}
        />
      </GroupedSection>
      <BooksGroup />
    </SettingsPage>
  )
}

/** The audiobooks' and readalouds' own way back, which the preferences keep. */
function BooksGroup() {
  const { data: preferences } = useGetGlobalPreferencesQuery()
  const [updatePreference] = useUpdateGlobalPreferenceMutation()
  if (!preferences) return null
  const rewind = preferences.automaticRewind
  const change = (patch: Partial<typeof rewind>) =>
    void updatePreference({
      name: "automaticRewind",
      value: { ...rewind, ...patch },
    })
  return (
    <GroupedSection
      title="Books"
      footer="A long break is a pause of more than five minutes. An interruption is a call, Siri or spoken directions."
    >
      <SwitchRow
        title="Automatic Rewind"
        on={rewind.enabled}
        onChange={(enabled) => change({ enabled })}
      />
      <StepperRow
        title="After a Long Break"
        value={rewind.afterBreak}
        text={`${rewind.afterBreak} s`}
        said={`${rewind.afterBreak} seconds`}
        min={1}
        max={30}
        step={1}
        disabled={!rewind.enabled}
        onChange={(afterBreak) => change({ afterBreak })}
      />
      <StepperRow
        title="After an Interruption"
        value={rewind.afterInterruption}
        text={`${rewind.afterInterruption} s`}
        said={`${rewind.afterInterruption} seconds`}
        min={1}
        max={30}
        step={1}
        disabled={!rewind.enabled}
        onChange={(afterInterruption) => change({ afterInterruption })}
      />
    </GroupedSection>
  )
}
