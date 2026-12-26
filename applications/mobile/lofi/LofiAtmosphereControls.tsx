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
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { describeAtmosphere, soundlessBook } from "@/modules/lofi-score/status"
import { SFIcon } from "@/podcasts/SFIcon"

import { PlayingSounds } from "./PlayingSounds"
import { soundSteps } from "./soundSteps"
import { type LofiAtmosphere } from "./useLofiAtmosphere"

/** A row whose control would change nothing now. */
const OFF = "opacity-40"

type Props = {
  atmosphere: LofiAtmosphere
  /** The panel of the open book: it says when this book has no sounds, and what is no use to it. */
  ofBook?: boolean
  /** A muted heading above the first group. */
  title?: string
  /** The room over the first group without a heading. In a sheet its bar brings some already. */
  className?: string
  /** Muted explanatory text under the last group. */
  footer?: string
  /** More rows for the last group. */
  children?: ReactNode
}

/** On and off with what plays now, the volume, the open book's sounds one by one, how much is going on, and the car. */
export function LofiAtmosphereControls({
  atmosphere,
  ofBook = false,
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
  const steps = soundSteps(sounds.intensity, sounds.defaultIntensity)
  const step = steps.find((each) => each.chosen)?.label
  const without = ofBook ? soundlessBook(status) : null
  const still = !sounds.enabled || without !== null
  const howMuch = (
    <GroupedRow
      title="How Much"
      value={step}
      accessibilityLabel={`How much is going on in the atmosphere, ${step}`}
      className={still ? OFF : ""}
      trailing={
        <SFIcon
          name="chevron.up.chevron.down"
          size={12}
          color={quiet}
          fallback={ChevronDown}
        />
      }
    />
  )

  return (
    <>
      {without ? (
        <Text
          variant="second"
          className="text-muted-foreground px-4 pb-2 text-center"
        >
          {`${without}.`}
        </Text>
      ) : null}
      <GroupedSection title={title} className={title ? "" : className}>
        <GroupedRow
          title="Atmosphere Sounds"
          subtitle={without ? undefined : describeAtmosphere(status)}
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
          className={still ? OFF : ""}
          trailing={
            isUsual || still ? undefined : (
              <WordButton
                label="Reset"
                accessibilityLabel="Reset the sounds’ volume"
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
              accessibilityLabel="The sounds’ volume under the voice"
              disabled={still}
              // The row is dim already.
              className="flex-1 opacity-100"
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
      {ofBook && !still ? <PlayingSounds atmosphere={atmosphere} /> : null}
      <GroupedSection footer={footer}>
        {still ? (
          howMuch
        ) : (
          <Menu
            actions={steps.map(({ value, label, chosen, usual }) => ({
              id: String(value),
              title: usual ? `${label} (Usual)` : label,
              state: chosen ? "on" : "off",
              onPress: () => void atmosphere.setIntensity(value),
            }))}
          >
            {howMuch}
          </Menu>
        )}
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
