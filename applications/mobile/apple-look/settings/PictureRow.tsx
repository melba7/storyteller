// LOFI-FORK: a show or a book as a row of a settings group (see FORK.md).
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { RowChevron } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { timedPress } from "@/modules/podcasts/routes"

/** How wide its picture is, and where its words and the line between two rows start. */
export const PICTURE = 48
export const PICTURE_INSET = 80

/**
 * A picture, two lines of the name, a quiet line under it and a quiet number at the end. `onPress`
 * leads to the show or the book.
 */
export function PictureRow({
  picture,
  title,
  line = "",
  value,
  label = [title, value, line].filter(Boolean).join(", "),
  onPress,
}: {
  picture: ReactNode
  title: string
  line?: string
  value?: string
  /** What VoiceOver reads, when it is not these words one after the other. */
  label?: string
  onPress?: (() => void) | undefined
}) {
  return (
    <Pressable
      className="active:bg-foreground/10 flex-row items-center gap-3 px-5 py-2.5"
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={timedPress(() => onPress?.())}
    >
      {picture}
      <View className="flex-1">
        <Text variant="body" numberOfLines={2}>
          {title}
        </Text>
        {line === "" ? null : (
          <Text variant="caption" className="text-muted-foreground mt-0.5">
            {line}
          </Text>
        )}
      </View>
      {value === undefined ? null : (
        <Text
          variant="body"
          className="text-muted-foreground"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {value}
        </Text>
      )}
      {onPress ? <RowChevron /> : null}
    </Pressable>
  )
}
