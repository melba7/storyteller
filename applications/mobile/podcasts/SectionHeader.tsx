// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { ChevronRight } from "lucide-react-native"
import { Pressable, View, useWindowDimensions } from "react-native"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"

/**
 * A section's bold title. With `onPress` it carries a grey chevron and opens the section's
 * page; without, it is a plain heading.
 */
export function SectionHeader({
  title,
  onPress,
}: {
  title: string
  onPress?: () => void
}) {
  const { fontScale } = useWindowDimensions()
  // One line: a long title ("Top in Religion & Spirituality") shrinks its box and ends in
  // "...", so the chevron stays beside it. It is large already, so at larger text it grows less
  // than the text under it and takes a second line: on a closed Duo even "Latest Episodes" was
  // cut off.
  const label = (
    <Text
      className="shrink text-[28px] leading-8 font-bold"
      numberOfLines={fontScale > 1 ? 2 : 1}
      maxFontSizeMultiplier={1.5}
    >
      {title}
    </Text>
  )
  if (!onPress) {
    return (
      <View
        className="px-safe-or-4 plus:px-safe-or-5 flex-row items-center gap-1 pt-7 pb-3"
        accessible
        accessibilityRole="header"
        accessibilityLabel={title}
      >
        {label}
      </View>
    )
  }
  return (
    <Pressable
      className="px-safe-or-4 plus:px-safe-or-5 flex-row items-center gap-1 pt-7 pb-3"
      accessibilityRole="header"
      accessibilityLabel={title}
      onPress={onPress}
    >
      {label}
      <Icon
        as={ChevronRight}
        size={24}
        className="text-muted-foreground shrink-0"
      />
    </Pressable>
  )
}
