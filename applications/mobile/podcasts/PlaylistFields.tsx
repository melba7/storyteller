// LOFI-FORK: the rows of a playlist's editor that no other page has (see docs/POLISH-DESIGN.md,
// FORK.md).
import { Circle, CircleCheck } from "lucide-react-native"
import { type ComponentProps } from "react"

import { GroupedRow } from "@/apple-look/GroupedList"
import { useTone } from "@/apple-look/Tone"
import { Input } from "@/components/ui/input"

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
