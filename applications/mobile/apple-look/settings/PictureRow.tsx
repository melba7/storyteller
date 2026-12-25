// LOFI-FORK: a show or a book as a row of a settings group (see FORK.md).
import { type ReactNode } from "react"
import { Pressable, View } from "react-native"

import { RowChevron } from "@/apple-look/GroupedList"
import { Text } from "@/components/ui/text"
import { timedPress } from "@/modules/podcasts/routes"

/** How wide its picture is, and where its words and the line between two rows start. */
export const PICTURE = 48
export const PICTURE_INSET = 80

/** A picture, two lines of the name and a quiet line. `onPress` leads to the show or the book. */
export function PictureRow({
  picture,
  title,
  line,
  onPress,
}: {
  picture: ReactNode
  title: string
  line: string
  onPress?: (() => void) | undefined
}) {
  return (
    <Pressable
      className="active:bg-foreground/10 flex-row items-center gap-3 px-5 py-2.5"
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${title}, ${line}`}
      disabled={!onPress}
      onPress={timedPress(() => onPress?.())}
    >
      {picture}
      <View className="flex-1">
        <Text variant="body" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="caption" className="text-muted-foreground mt-0.5">
          {line}
        </Text>
      </View>
      {onPress ? <RowChevron /> : null}
    </Pressable>
  )
}
