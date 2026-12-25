// LOFI-FORK: the atmosphere's controls, shared by the player's sheet and Settings (see FORK.md).
import { ChevronDown, Volume1, Volume2 } from "lucide-react-native"
import { type ReactNode } from "react"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { WordButton } from "@/apple-look/Buttons"
import { GroupedRow, GroupedSection } from "@/apple-look/GroupedList"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { RADIUS } from "@/apple-look/look"
import { Menu } from "@/components/ui/menu"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { describeAtmosphere } from "@/modules/lofi-score/status"
import { SFIcon } from "@/podcasts/SFIcon"

import { soundSteps } from "./soundSteps"
import { type LofiAtmosphere } from "./useLofiAtmosphere"

type Props = {
  atmosphere: LofiAtmosphere
  /** A muted heading above the first group. */
  title?: string
  /** The room over the first group without a heading. In a sheet its bar brings some already. */
  className?: string
  /** Muted explanatory text under the last group. */
  footer?: string
  /** More rows for the last group. */
  children?: ReactNode
}

/** On and off with what plays now, the volume, how much is going on, and the car. */
export function LofiAtmosphereControls({
  atmosphere,
  title,
  className = "mt-1",
  footer,
  children,
}: Props) {
  const quiet = useCSSVariable("--color-muted-foreground") as string
  const { status } = atmosphere
  if (!status) {
    return (
      <SkeletonGroup className={cn("gap-7 pb-4", title ? "pt-9" : className)}>
        <Skeleton height={148} radius={RADIUS.group} />
        <Skeleton height={148} radius={RADIUS.group} />
      </SkeletonGroup>
    )
  }
  const sounds = status.atmosphere
  const [quietest = -40, loudest = 0] = sounds.levelRange
  const level = Math.min(loudest, Math.max(quietest, sounds.levelDB))
  const isUsual = Math.round(level) === Math.round(sounds.defaultLevelDB)
  const steps = soundSteps(sounds.intensity)
  const step = steps.find((each) => each.chosen)?.label

  return (
    <>
      <GroupedSection title={title} className={title ? "" : className}>
        <GroupedRow
          title="Atmosphere Sounds"
          subtitle={describeAtmosphere(status)}
          trailing={
            <Switch
              accessibilityLabel="Atmosphere sounds"
              checked={sounds.enabled}
              disabled={!sounds.available}
              onCheckedChange={(enabled) => void atmosphere.setEnabled(enabled)}
            />
          }
        />
        <GroupedRow
          title="Volume Under the Voice"
          trailing={
            isUsual ? undefined : (
              <WordButton
                label="Reset"
                accessibilityLabel="Reset the sounds' volume"
                onPress={() => void atmosphere.setLevel(null)}
              />
            )
          }
        >
          <View className="w-full flex-row items-center gap-3 pb-3">
            <SFIcon
              name="speaker.fill"
              size={16}
              color={quiet}
              fallback={Volume1}
            />
            <Slider
              accessibilityLabel="The sounds' volume under the voice"
              disabled={!sounds.enabled}
              className="flex-1"
              start={quietest}
              stop={loudest}
              step={1}
              value={level}
              onValueChange={(value) =>
                void atmosphere.setLevel(Math.round(value))
              }
            />
            <SFIcon
              name="speaker.wave.3.fill"
              size={16}
              color={quiet}
              fallback={Volume2}
            />
          </View>
        </GroupedRow>
      </GroupedSection>
      <GroupedSection footer={footer}>
        <Menu
          actions={steps.map(({ value, label, chosen }) => ({
            id: String(value),
            title: label,
            state: chosen ? "on" : "off",
            onPress: () => void atmosphere.setIntensity(value),
          }))}
        >
          <GroupedRow
            title="How Much"
            value={step}
            accessibilityLabel={`How much is going on in the atmosphere, ${step}`}
            disabled={!sounds.enabled}
            trailing={
              <SFIcon
                name="chevron.up.chevron.down"
                size={12}
                color={quiet}
                fallback={ChevronDown}
              />
            }
          />
        </Menu>
        <GroupedRow
          title="Off in the Car"
          subtitle="No sounds through CarPlay"
          trailing={
            <Switch
              accessibilityLabel="Atmosphere sounds off in the car"
              checked={status.mutedInCar}
              onCheckedChange={(muted) => void atmosphere.setMutedInCar(muted)}
            />
          }
        />
        {children}
      </GroupedSection>
    </>
  )
}
