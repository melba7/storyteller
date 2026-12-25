// LOFI-FORK: the pill with the chapter that plays, over a player's queue (see FORK.md).
import { ChevronDown } from "lucide-react-native"
import { View } from "react-native"

import { Text } from "@/components/ui/text"
import { PressableScale } from "@/podcasts/PressableScale"
import { SFIcon } from "@/podcasts/SFIcon"

import { usePlayerColors } from "./PlayerGround"
import { pillColor } from "./playerColors"
import { WORDS_MAX_SCALE } from "./playerPlan"

/** As wide as the column. A tap opens the list of chapters. */
export function ChapterPill({
  title,
  onPress,
}: {
  title: string
  onPress: () => void
}) {
  const colors = usePlayerColors()
  return (
    <PressableScale
      size="row"
      accessibilityRole="button"
      accessibilityLabel={`Chapter: ${title}. Show the chapters`}
      onPress={onPress}
    >
      <View
        className="min-h-[47px] flex-row items-center gap-3 rounded-full px-5"
        style={{ backgroundColor: pillColor(colors) }}
      >
        <Text
          variant="rowTitle"
          className="flex-1"
          style={{ color: colors.ink }}
          numberOfLines={1}
          maxFontSizeMultiplier={WORDS_MAX_SCALE}
        >
          {title}
        </Text>
        <SFIcon
          name="chevron.down"
          size={14}
          color={colors.tint}
          fallback={ChevronDown}
        />
      </View>
    </PressableScale>
  )
}
