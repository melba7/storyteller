// LOFI-FORK: one of a few choices on the players' sheets, such as a speed or a sleep time (see
// FORK.md).
import { Pressable } from "react-native"

import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { pick } from "@/podcasts/haptics"

import { CHIP } from "./chip"

/** At least 44 high, as wide as its share of the row. The chosen one is filled with the accent. */
export function SheetChip({
  title,
  label,
  chosen = false,
  onPress,
}: {
  title: string
  /** What VoiceOver says. */
  label: string
  chosen?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      className={cn(
        "min-h-11 flex-1 items-center justify-center rounded-full active:opacity-60",
        chosen ? "bg-primary-fill" : "bg-sheet-group",
      )}
      style={{ paddingHorizontal: CHIP.sides }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: chosen }}
      onPress={() => {
        pick()
        onPress()
      }}
    >
      <Text
        variant="pill"
        className={chosen ? "text-primary-fill-foreground" : ""}
        style={{ fontVariant: ["tabular-nums"] }}
        // One line, so that the chips of a row are equally high.
        numberOfLines={1}
        maxFontSizeMultiplier={CHIP.maxScale}
        adjustsFontSizeToFit
      >
        {title}
      </Text>
    </Pressable>
  )
}
