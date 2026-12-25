// LOFI-FORK: two or three choices beside each other in one track (see docs/POLISH-DESIGN.md,
// FORK.md). A stand-in with the shape of the section switch's, until that one is there.
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"
import { pick } from "@/podcasts/haptics"

export function Segments<T extends string>({
  items,
  chosen,
  onChoose,
  label,
}: {
  items: readonly { id: T; label: string }[]
  chosen: T
  onChoose: (id: T) => void
  /** What the choice is about, for VoiceOver. */
  label: string
}) {
  const tone = useTone()
  return (
    <View className="h-11 flex-row" accessibilityLabel={label}>
      <View
        pointerEvents="none"
        className="absolute inset-x-0 top-1 bottom-1 rounded-full"
        style={{ backgroundColor: tone.pill }}
      />
      {items.map((item) => {
        const on = item.id === chosen
        return (
          <Pressable
            key={item.id}
            className="flex-1 justify-center px-[3px] active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${item.label}`}
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (on) return
              pick()
              onChoose(item.id)
            }}
          >
            <View
              className={cn(
                "h-[30px] items-center justify-center rounded-full px-2",
                on && "bg-background border-foreground/15 border",
              )}
            >
              <Text
                variant="pill"
                style={{ color: on ? tone.ink : tone.quiet }}
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
              >
                {item.label}
              </Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
