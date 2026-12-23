// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter } from "expo-router"
import { CircleAlert, Minus, Podcast, Plus } from "lucide-react-native"
import { type ReactNode, useEffect, useRef } from "react"
import { Alert, ScrollView, View } from "react-native"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Menu } from "@/components/ui/menu"
import { Switch } from "@/components/ui/switch"
import { Text } from "@/components/ui/text"
import { saveShowSettings } from "@/modules/podcasts/dbSettings"
import { readableError } from "@/modules/podcasts/nativeError"
import { speedLabel } from "@/modules/podcasts/playbackRules"
import {
  type AfterPlayed,
  type AutoUpNext,
  KEEP_NEWEST,
  SKIP_MAX,
  type ShowSettings,
  UNPLAYED_DAYS,
  afterDaysLabel,
  afterPlayedLabel,
  followLabel,
  keepNewestLabel,
  skipLabel,
  stepSkip,
  upNextLabel,
} from "@/modules/podcasts/showSettings"
import {
  BOOST_BODY,
  BOOST_CHOICES,
  type BoostStrength,
  TRIM_BODY,
  TRIM_CHOICES,
  type TrimStrength,
  boostLabel,
  trimLabel,
} from "@/modules/podcasts/sound"

import { EmptyState } from "./EmptyState"
import { RowsSkeleton } from "./RowsSkeleton"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { ROW, SettingsGroup } from "./SettingsGroup"
import { useShow } from "./hooks"
import { useBigWords } from "./useBigWords"

const SPEEDS = [0.8, 1, 1.2, 1.5, 1.7, 2, 2.5, 3]

/** The text under the title has the row's whole width: "Follow the main setting" is a wide button. */
function Row({
  title,
  body,
  below,
  children,
}: {
  title: string
  body?: string
  /** The control stands under the title, for large words. */
  below?: boolean
  children: ReactNode
}) {
  return (
    <View className={`${ROW} py-3`}>
      <View className="flex-row items-center gap-3">
        <View className="flex-1 items-start gap-2">
          <Text className="font-semibold">{title}</Text>
          {below ? children : null}
        </View>
        {below ? null : children}
      </View>
      {body ? (
        <Text className="text-muted-foreground mt-1 text-sm">{body}</Text>
      ) : null}
    </View>
  )
}

function SwitchRow(props: {
  title: string
  body?: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <Row title={props.title} {...(props.body ? { body: props.body } : {})}>
      <Switch
        accessibilityLabel={props.title}
        checked={props.checked}
        onCheckedChange={props.onChange}
      />
    </Row>
  )
}

const BOOST_OPTIONS: readonly (BoostStrength | null)[] = [
  null,
  ...BOOST_CHOICES,
]
const TRIM_OPTIONS: readonly (TrimStrength | null)[] = [null, ...TRIM_CHOICES]

/** A row whose value is picked from a menu. */
function ChoiceRow<T extends string | number | boolean | null>({
  title,
  body,
  value,
  options,
  label,
  onChange,
}: {
  title: string
  body?: string
  value: T
  options: readonly T[]
  label: (value: T) => string
  onChange: (value: T) => void
}) {
  const below = useBigWords()
  return (
    <Row title={title} below={below} {...(body ? { body } : {})}>
      <Menu
        actions={options.map((option) => ({
          id: String(option),
          title: label(option),
          state: option === value ? "on" : "off",
          onPress: () => onChange(option),
        }))}
      >
        <Button
          variant="outline"
          size="sm"
          // The theme's border colour can be the card's own.
          className="border-foreground/10"
          accessibilityLabel={`${title}: ${label(value)}`}
        >
          <Text className="shrink">{label(value)}</Text>
        </Button>
      </Menu>
    </Row>
  )
}

function SkipRow({
  title,
  seconds,
  onStep,
}: {
  title: string
  seconds: number
  /** One step less (-1) or more (1), from the value last asked for. */
  onStep: (direction: 1 | -1) => void
}) {
  const below = useBigWords()
  const steps = (
    <>
      <Button
        variant="outline"
        size="icon"
        className="border-foreground/10"
        accessibilityLabel={`Less ${title}`}
        disabled={seconds <= 0}
        onPress={() => onStep(-1)}
      >
        <Icon as={Minus} size={18} className="text-foreground" />
      </Button>
      <Text className={`text-center ${below ? "min-w-28 shrink" : "w-28"}`}>
        {skipLabel(seconds)}
      </Text>
      <Button
        variant="outline"
        size="icon"
        className="border-foreground/10"
        accessibilityLabel={`More ${title}`}
        disabled={seconds >= SKIP_MAX}
        onPress={() => onStep(1)}
      >
        <Icon as={Plus} size={18} className="text-foreground" />
      </Button>
    </>
  )
  return (
    <Row title={title} below={below}>
      {below ? (
        <View className="flex-row items-center gap-3">{steps}</View>
      ) : (
        steps
      )}
    </Row>
  )
}

const FOLLOW = [null, true, false] as const
const AFTER_PLAYED: readonly AfterPlayed[] = ["never", "now", "day", "week"]
const UP_NEXT: readonly AutoUpNext[] = ["off", "top", "bottom"]
const DAYS: readonly (number | null)[] = [null, ...UNPLAYED_DAYS]
const KEEP: readonly (number | null)[] = [null, ...KEEP_NEWEST]
const SPEED_CHOICES: readonly (number | null)[] = [null, ...SPEEDS]

/** One show's own settings: playback, new episodes, ads and archiving. */
export function ShowSettingsScreen({ id }: { id: string }) {
  const router = useRouter()
  const show = useShow(id)
  const current = show.data
  // The settings as last asked for, until the library has read them back: a second change
  // before that builds on the first instead of undoing it.
  const pending = useRef<ShowSettings | null>(null)
  useEffect(() => {
    if (
      pending.current !== null &&
      current &&
      JSON.stringify(pending.current) === JSON.stringify(current.settings)
    ) {
      pending.current = null
    }
  }, [current])
  if (show.loading) {
    return (
      <>
        <BelowBar>
          <RowsSkeleton place="card" />
        </BelowBar>
        <ScreenBar title="Show settings" />
      </>
    )
  }
  if (!current) {
    return (
      <>
        <BelowBar>
          <EmptyState
            icon={show.error ? CircleAlert : Podcast}
            {...(show.error ? { tone: "error" as const } : {})}
            title={
              show.error ? "Couldn't load the show" : "This show isn't here"
            }
            body={show.error ?? "This show isn't in your library."}
            action={{ label: "Go back", onPress: () => router.back() }}
          />
        </BelowBar>
        <ScreenBar title="Show settings" />
      </>
    )
  }
  const settings = current.settings
  const latest = () => pending.current ?? settings
  const change = (patch: Partial<ShowSettings>) => {
    const next = { ...latest(), ...patch }
    pending.current = next
    saveShowSettings(id, next).catch((cause: unknown) => {
      pending.current = null
      console.warn("Couldn't save the show's settings", cause)
      Alert.alert("Couldn't save the setting", readableError(cause))
    })
  }
  return (
    <>
      <ScrollView
        className="bg-background flex-1"
        contentContainerClassName="px-safe-or-4 plus:px-safe-or-5 pb-12"
        contentInsetAdjustmentBehavior="automatic"
      >
        <SettingsGroup title="Playback">
          <SkipRow
            title="Skip intro"
            seconds={settings.skipIntro}
            // A quick second tap steps on from the first one, not from the value shown.
            onStep={(direction) =>
              change({
                skipIntro: stepSkip(latest().skipIntro, direction),
              })
            }
          />
          <SkipRow
            title="Skip outro"
            seconds={settings.skipOutro}
            onStep={(direction) =>
              change({
                skipOutro: stepSkip(latest().skipOutro, direction),
              })
            }
          />
          <ChoiceRow
            title="Speed"
            body="This show's own speed, or the player's."
            value={settings.speed}
            options={SPEED_CHOICES}
            label={(v) => (v === null ? "Follow the player" : speedLabel(v))}
            onChange={(speed) => change({ speed })}
          />
          <ChoiceRow
            title="Volume boost"
            body={BOOST_BODY}
            value={settings.voiceBoost}
            options={BOOST_OPTIONS}
            label={(v) =>
              v === null ? "Follow the main setting" : boostLabel(v)
            }
            onChange={(voiceBoost) => change({ voiceBoost })}
          />
          <ChoiceRow
            title="Trim silence"
            body={TRIM_BODY}
            value={settings.trimSilence}
            options={TRIM_OPTIONS}
            label={(v) =>
              v === null ? "Follow the main setting" : trimLabel(v)
            }
            onChange={(trimSilence) => change({ trimSilence })}
          />
        </SettingsGroup>
        <SettingsGroup title="New episodes">
          <SwitchRow
            title="Download new episodes"
            body="Only when the main setting in Profile is on too."
            checked={settings.autoDownload}
            onChange={(autoDownload) => change({ autoDownload })}
          />
          <ChoiceRow
            title="Add to Up Next"
            value={settings.autoUpNext}
            options={UP_NEXT}
            label={upNextLabel}
            onChange={(autoUpNext) => change({ autoUpNext })}
          />
          <SwitchRow
            title="Notify about new episodes"
            checked={settings.notify}
            onChange={(notify) => change({ notify })}
          />
        </SettingsGroup>
        <SettingsGroup title="Ads">
          <ChoiceRow
            title="Skip ads"
            value={settings.skipAds}
            options={FOLLOW}
            label={followLabel}
            onChange={(skipAds) => change({ skipAds })}
          />
          <ChoiceRow
            title="Skip the hosts' own plugs"
            value={settings.skipPlugs}
            options={FOLLOW}
            label={followLabel}
            onChange={(skipPlugs) => change({ skipPlugs })}
          />
        </SettingsGroup>
        <SettingsGroup title="Archive">
          <ChoiceRow
            title="After playing"
            body="Archiving removes the download. The episode being played or in Up Next stays."
            value={settings.archiveAfterPlayed}
            options={AFTER_PLAYED}
            label={afterPlayedLabel}
            onChange={(archiveAfterPlayed) => change({ archiveAfterPlayed })}
          />
          <ChoiceRow
            title="After days unplayed"
            value={settings.archiveAfterDays}
            options={DAYS}
            label={afterDaysLabel}
            onChange={(archiveAfterDays) => change({ archiveAfterDays })}
          />
          <ChoiceRow
            title="Keep only"
            value={settings.keepNewest}
            options={KEEP}
            label={keepNewestLabel}
            onChange={(keepNewest) => change({ keepNewest })}
          />
        </SettingsGroup>
      </ScrollView>
      <ScreenBar title={current.title} />
    </>
  )
}
