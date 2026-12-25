// LOFI-FORK: the rows of a playlist's editor (see docs/POLISH-DESIGN.md, FORK.md).
import { ChevronsUpDown, Circle, CircleCheck } from "lucide-react-native"
import { type ComponentProps } from "react"

import { GroupedRow } from "@/apple-look/GroupedList"
import { TapMenu } from "@/apple-look/TapMenu"
import { useTone } from "@/apple-look/Tone"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"

import { PressableScale } from "./PressableScale"
import { SFIcon } from "./SFIcon"

/** A row that is a field over its whole width. */
export function NameRow(props: ComponentProps<typeof Input>) {
  return (
    <Input
      className="min-h-[54px] rounded-none bg-transparent px-5 py-2.5"
      returnKeyType="done"
      clearButtonMode="while-editing"
      {...props}
    />
  )
}

/** A row with a number of minutes at its end; "Any" stands there while there is none. */
export function MinutesRow({
  title,
  label,
  value,
  onChange,
}: {
  title: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <GroupedRow
      title={title}
      trailing={
        <Input
          className="w-24 bg-transparent px-0 text-right"
          value={value}
          onChangeText={onChange}
          keyboardType="number-pad"
          // Larger, "Any" no longer fits: iOS shrinks it and it sinks to the field's lower edge.
          maxFontSizeMultiplier={2}
          placeholder="Any"
          accessibilityLabel={label}
        />
      }
    />
  )
}

export function SwitchRow({
  title,
  checked,
  onChange,
}: {
  title: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <GroupedRow
      title={title}
      trailing={
        <Switch
          accessibilityLabel={title}
          checked={checked}
          onCheckedChange={onChange}
        />
      }
    />
  )
}

/** A row whose value is picked from a menu, which opens from the whole row. */
export function ChoiceRow<T extends string>({
  title,
  value,
  choices,
  onChange,
}: {
  title: string
  value: T
  choices: readonly { id: T; title: string }[]
  onChange: (value: T) => void
}) {
  const { quiet } = useTone()
  const current = choices.find((choice) => choice.id === value)?.title ?? ""
  return (
    <TapMenu
      label={`${title}: ${current}`}
      entries={choices.map((choice) => ({
        id: choice.id,
        title: choice.title,
        on: choice.id === value,
      }))}
      onSelect={(id) => {
        const choice = choices.find((one) => one.id === id)
        if (choice) onChange(choice.id)
      }}
      trigger={
        <GroupedRow
          title={title}
          value={current}
          trailing={
            <SFIcon
              name="chevron.up.chevron.down"
              size={13}
              color={quiet}
              fallback={ChevronsUpDown}
            />
          }
        />
      }
    />
  )
}

/** A row to tick, one of several (the shows, the played states). */
export function PickRow({
  title,
  picked,
  onToggle,
}: {
  title: string
  picked: boolean
  onToggle: () => void
}) {
  const { accent, quiet } = useTone()
  return (
    <PressableScale
      size="row"
      haptic="pick"
      className="active:bg-foreground/10"
      accessibilityRole="checkbox"
      accessibilityState={{ checked: picked }}
      accessibilityLabel={title}
      onPress={onToggle}
    >
      <GroupedRow
        title={title}
        trailing={
          // The empty circle shows that a row can be ticked, as when episodes are picked.
          <SFIcon
            name={picked ? "checkmark.circle.fill" : "circle"}
            size={22}
            color={picked ? accent : quiet}
            fallback={picked ? CircleCheck : Circle}
          />
        }
      />
    </PressableScale>
  )
}
