// LOFI-FORK: a group of rows on a sheet, a step lighter than the sheet (see FORK.md).
import { Children, Fragment, isValidElement } from "react"
import { View } from "react-native"

import { type GroupedSection } from "@/apple-look/GroupedList"
import { RADIUS } from "@/apple-look/look"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"

/** `GroupedSection` for a sheet: the group has the sheet's colours and stands closer. */
export function SheetSection({
  title,
  footer,
  className,
  children,
}: Parameters<typeof GroupedSection>[0]) {
  const rows = Children.toArray(children)
  return (
    <View className={cn("mt-4", className)}>
      {title ? (
        <Text
          variant="cardTitle"
          accessibilityRole="header"
          className="text-muted-foreground mb-2 px-4"
        >
          {title}
        </Text>
      ) : null}
      <View
        className="bg-sheet-group overflow-hidden"
        style={{ borderRadius: RADIUS.group }}
      >
        {rows.map((row, index) => (
          <Fragment key={isValidElement(row) ? row.key : index}>
            {index > 0 ? <View className="bg-border ml-4 h-px" /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {typeof footer === "string" ? (
        <Text variant="caption" className="text-muted-foreground mt-2 px-4">
          {footer}
        </Text>
      ) : footer ? (
        <View className="mt-2 px-4">{footer}</View>
      ) : null}
    </View>
  )
}
