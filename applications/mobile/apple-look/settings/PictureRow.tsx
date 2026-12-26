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
 * A picture, two lines of the name with a quiet number at its end, and a quiet line under both.
 * `onPress` leads to the show or the book.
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
        <View className="flex-row items-baseline gap-3">
          <Text variant="body" className="flex-1" numberOfLines={2}>
            {title}
          </Text>
          {value === undefined ? null : (
            <Text
              variant="body"
              className="text-muted-foreground"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {value}
            </Text>
          )}
        </View>
        {line === "" ? null : (
          <Text variant="caption" className="text-muted-foreground mt-0.5">
            {line}
          </Text>
        )}
      </View>
      {onPress ? <RowChevron /> : null}
    </Pressable>
  )
}
