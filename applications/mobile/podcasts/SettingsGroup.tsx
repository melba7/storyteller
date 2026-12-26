// LOFI-FORK: the podcasts section's screens (see FORK.md).
//
// The groups of apple-look/GroupedList.tsx for rows that bring their own line (`ROW`). For new
// pages use `GroupedSection` and `GroupedRow`, which draw the lines by themselves.
import type { LucideIcon } from "lucide-react-native"
import type { ReactNode } from "react"
import { Pressable, View } from "react-native"

import {
  RowChevron,
  RowSymbol,
  groupTitleClass,
  useGroupClass,
  useRowSymbols,
} from "@/apple-look/GroupedList"
import { Icon } from "@/components/ui/icon"
import { Switch } from "@/components/ui/switch"
import { Text } from "@/components/ui/text"
import { timedPress } from "@/modules/podcasts/routes"

/** The line under a row. */
export const ROW = "border-border border-b"

/**
 * A titled group of settings rows. Give each row `ROW`; the inner `-mb-px` pushes the last row's
 * line out of the box, where it is clipped.
 */
export function SettingsGroup({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  const group = useGroupClass()
  return (
    <View className="pt-9">
      <Text
        variant="cardTitle"
        className={groupTitleClass}
        accessibilityRole="header"
      >
        {title}
      </Text>
      <View className={`${group} px-5`}>
        <View className="-mb-px">{children}</View>
      </View>
    </View>
  )
}

/** A row's words: the title, and a quiet line under it. */
function Words({ title, body }: { title: string; body: string }) {
  return (
    <View className="flex-1">
      <Text variant="body">{title}</Text>
      {body === "" ? null : (
        <Text variant="caption" className="text-muted-foreground mt-0.5">
          {body}
        </Text>
      )}
    </View>
  )
}

/** A row with a title, a line under it and a switch; the switch waits until `checked` is known. */
export function SwitchRow({
  title,
  body,
  checked,
  onChange,
}: {
  title: string
  body: string
  checked: boolean | null
  onChange: (on: boolean) => void
}) {
  return (
    <View className={`${ROW} min-h-[54px] flex-row items-center gap-3 py-2.5`}>
      <Words title={title} body={body} />
      {checked === null ? null : (
        <Switch
          accessibilityLabel={title}
          checked={checked}
          onCheckedChange={onChange}
        />
      )}
    </View>
  )
}

/** A row that opens another screen: a symbol, a title, a line under it and a chevron. */
export function LinkRow({
  icon,
  title,
  body,
  label,
  onPress,
}: {
  icon: LucideIcon
  title: string
  body: string
  label: string
  onPress: () => void
}) {
  return (
    <Pressable
      // To the group's sides, so that the whole row answers.
      className="active:bg-foreground/10 -mx-5 flex-row items-center gap-3 pl-5"
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={timedPress(onPress)}
    >
      <RowSymbol>
        <Icon
          as={icon}
          size={useRowSymbols().symbol}
          className="text-primary"
        />
      </RowSymbol>
      <View
        className={`${ROW} min-h-[54px] flex-1 flex-row items-center gap-3 py-2.5 pr-5`}
      >
        <Words title={title} body={body} />
        <RowChevron />
      </View>
    </Pressable>
  )
}
