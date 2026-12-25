// LOFI-FORK: the rows of the settings pages (see docs/POLISH-DESIGN.md, FORK.md).
//
// A choice of a few is a row whose value opens a menu, a yes or no is a switch, a number has minus
// and plus, and what leads on has a chevron. They all are the grouped lists' own row.
import { Check, ChevronsUpDown } from "lucide-react-native"
import { type ReactNode } from "react"
import { ActivityIndicator, View } from "react-native"

import { type Symbol } from "@/apple-look/Buttons"
import { GroupedRow } from "@/apple-look/GroupedList"
import { useTone } from "@/apple-look/Tone"
import { Menu } from "@/components/ui/menu"
import { Switch } from "@/components/ui/switch"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { pick } from "@/podcasts/haptics"

import { Stepper } from "./Stepper"

type Common = {
  title: string
  /** A quiet line under the title, only where the title does not say it all. */
  line?: ReactNode
  disabled?: boolean | undefined
}

/** The symbol at the left of a row. The row keeps a column for it. */
export function AccentSymbol({ symbol }: { symbol: Symbol }) {
  return <SFIcon {...symbol} size={22} color={useTone().accent} />
}

/** Yes or no. The switch waits until `on` is known, and its row keeps its height meanwhile. */
export function SwitchRow({
  title,
  line,
  on,
  onChange,
  disabled,
}: Common & { on: boolean | null; onChange: (on: boolean) => void }) {
  return (
    <GroupedRow
      title={title}
      subtitle={line}
      disabled={disabled}
      trailing={
        on === null ? (
          <View className="h-7" />
        ) : (
          <Switch
            accessibilityLabel={title}
            checked={on}
            disabled={disabled}
            onCheckedChange={onChange}
          />
        )
      }
    />
  )
}

/** One of a few, behind a menu of iOS. The whole row opens it. */
export function MenuRow<T extends string | number | boolean | null>({
  title,
  line,
  value,
  choices,
  label,
  onChoose,
  disabled,
}: Common & {
  value: T
  choices: readonly T[]
  label: (choice: T) => string
  onChoose: (choice: T) => void
}) {
  const { quiet } = useTone()
  return (
    <Menu
      actions={choices.map((choice) => ({
        id: String(choice),
        title: label(choice),
        state: choice === value ? "on" : "off",
        onPress: () => {
          pick()
          onChoose(choice)
        },
      }))}
    >
      <GroupedRow
        title={title}
        subtitle={line}
        value={label(value)}
        disabled={disabled}
        accessibilityLabel={`${title}, ${label(value)}`}
        trailing={
          <SFIcon
            name="chevron.up.chevron.down"
            fallback={ChevronsUpDown}
            size={12}
            color={quiet}
          />
        }
      />
    </Menu>
  )
}

/** Leads to another page. */
export function LinkRow({
  title,
  line,
  value,
  symbol,
  leading = symbol ? <AccentSymbol symbol={symbol} /> : undefined,
  label,
  disabled,
  onPress,
}: Common & {
  value?: ReactNode
  symbol?: Symbol
  /** Something else than a symbol at the left. */
  leading?: ReactNode
  /** What VoiceOver reads, when it is not the title and the value. */
  label?: string
  onPress: () => void
}) {
  const said =
    label ?? (typeof value === "string" ? `${title}, ${value}` : title)
  return (
    <GroupedRow
      title={title}
      subtitle={line}
      value={value}
      leading={leading}
      disabled={disabled}
      accessibilityLabel={said}
      onPress={onPress}
    />
  )
}

/** A number with minus and plus. `text` is how it is written, `said` how it is read out. */
export function StepperRow({
  title,
  line,
  value,
  text,
  said = text,
  min,
  max,
  step,
  onChange,
  disabled,
}: Common & {
  value: number
  text: string
  said?: string
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  return (
    <GroupedRow
      title={title}
      subtitle={line}
      value={text}
      disabled={disabled}
      trailing={
        <Stepper
          label={title}
          value={value}
          said={said}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={onChange}
        />
      }
    />
  )
}

/** Something to do, in the accent, or in red when it takes something away. */
export function ActionRow({
  title,
  line,
  label,
  symbol,
  destructive = false,
  busy = false,
  disabled = false,
  onPress,
}: Common & {
  label?: string
  symbol?: Symbol
  destructive?: boolean
  /** It is being done: a small wheel stands at the right and the row waits. */
  busy?: boolean
  onPress: () => void
}) {
  return (
    <GroupedRow
      title={title}
      subtitle={line}
      leading={symbol ? <AccentSymbol symbol={symbol} /> : undefined}
      tinted={!destructive}
      destructive={destructive}
      disabled={disabled || busy}
      hideChevron
      trailing={busy ? <ActivityIndicator /> : undefined}
      accessibilityLabel={label ?? title}
      onPress={onPress}
    />
  )
}

/** One of a list on a page of its own, with a check mark when it is the one. */
export function CheckRow({
  title,
  line,
  leading,
  chosen,
  onPress,
}: Common & { leading?: ReactNode; chosen: boolean; onPress: () => void }) {
  const { accent } = useTone()
  return (
    <GroupedRow
      title={title}
      subtitle={line}
      leading={leading}
      hideChevron
      accessibilityLabel={chosen ? `${title}, chosen` : title}
      trailing={
        chosen ? (
          <SFIcon name="checkmark" fallback={Check} size={17} color={accent} />
        ) : undefined
      }
      onPress={() => {
        pick()
        onPress()
      }}
    />
  )
}

/** What went wrong, in red, under the row it belongs to or under a group. */
export function Problem({ children }: { children: ReactNode }) {
  return (
    <Text
      variant="caption"
      className="text-destructive"
      accessibilityLiveRegion="polite"
    >
      {children}
    </Text>
  )
}

/** A fact: a word and its value. */
export function FactRow({
  title,
  line,
  value,
}: Common & { value?: ReactNode }) {
  return <GroupedRow title={title} subtitle={line} value={value} />
}
