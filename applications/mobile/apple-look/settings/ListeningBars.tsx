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
  const week = bars.length <= 7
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
                className={week ? "rounded-t-[5px]" : "rounded-t-[2px]"}
                style={{
                  // A bar grows with its column, and stays a bar on a wide sheet.
                  width: "60%",
                  maxWidth: week ? 40 : 12,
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
                width: week ? "100%" : 60,
                ...(!week && index === today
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

/** How high the bars of the row in Settings are. */
const SMALL = 36

/** The week as seven small bars, for the row in Settings. */
export function SmallBars({ bars }: { bars: readonly DayBar[] }) {
  const tone = useTone()
  return (
    <View
      className="flex-row items-end gap-1"
      style={{ height: SMALL }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {bars.map((bar) => (
        <View
          key={bar.key}
          className="w-1.5 rounded-full"
          style={{
            height: Math.max(6, bar.height * SMALL),
            backgroundColor: bar.seconds > 0 ? tone.accent : tone.line,
          }}
        />
      ))}
    </View>
  )
}
