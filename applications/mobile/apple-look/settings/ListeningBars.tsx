// LOFI-FORK: a bar for each day of listening (see docs/POLISH-DESIGN.md, FORK.md).
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { spokenLength } from "@/modules/podcasts/lengths"
import { type DayBar } from "@/modules/podcasts/stats"
import { pick } from "@/podcasts/haptics"

import { dayWords, underBar } from "./listening"

const HEIGHT = 128

/**
 * One colour, because there is one thing to compare: the days. A tapped bar stays strong, and the
 * page says its time on top. The whole column takes the finger, not only the bar.
 */
export function ListeningBars({
  bars,
  chosen,
  onChoose,
}: {
  bars: readonly DayBar[]
  chosen: string | null
  onChoose: (key: string | null) => void
}) {
  const tone = useTone()
  const thick = bars.length <= 7 ? 22 : 7
  const today = bars.length - 1
  return (
    <View className="flex-row">
      {bars.map((bar, index) => {
        const on = bar.key === chosen
        return (
          <Pressable
            key={bar.key}
            className="flex-1 items-center"
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${dayWords(bar)}, ${spokenLength(bar.seconds) || "nothing"}`}
            onPress={() => {
              pick()
              onChoose(on ? null : bar.key)
            }}
          >
            <View
              className="w-full items-center justify-end border-b"
              style={{ height: HEIGHT, borderColor: tone.line }}
            >
              <View
                className="rounded-t-[4px]"
                style={{
                  width: thick,
                  height:
                    bar.seconds > 0 ? Math.max(3, bar.height * HEIGHT) : 0,
                  backgroundColor: tone.accent,
                  opacity: chosen === null || on ? 1 : 0.35,
                }}
              />
            </View>
            {/* In a month only every tenth day has room for its date, so the box is wider. */}
            <Text
              variant="date"
              className="pt-1.5 text-center"
              style={{
                color:
                  on || (chosen === null && index === today)
                    ? tone.ink
                    : tone.quiet,
                width: bars.length <= 7 ? "100%" : 60,
                ...(bars.length > 7 && index === today
                  ? { textAlign: "right", marginLeft: -48 }
                  : {}),
              }}
              numberOfLines={1}
              maxFontSizeMultiplier={1.4}
              accessible={false}
            >
              {underBar(bar, bars.length)}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** The week as seven small bars, for the row in Profile. */
export function SmallBars({ bars }: { bars: readonly DayBar[] }) {
  const tone = useTone()
  return (
    <View
      className="h-7 flex-row items-end gap-[3px]"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {bars.map((bar) => (
        <View
          key={bar.key}
          className="w-[5px] rounded-t-[2px]"
          style={{
            height: Math.max(2, bar.height * 28),
            backgroundColor: bar.seconds > 0 ? tone.accent : tone.line,
          }}
        />
      ))}
    </View>
  )
}
