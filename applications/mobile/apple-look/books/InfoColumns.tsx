// LOFI-FORK: facts in columns, as Apple Podcasts has them under "Information" (see
// docs/POLISH-DESIGN.md, FORK.md).
import { ChevronRight } from "lucide-react-native"
import { type ReactElement, type ReactNode } from "react"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { useWordsWidth } from "@/apple-look/useWordsWidth"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { useBigWords } from "@/podcasts/useBigWords"
import { usePageFrame } from "@/podcasts/usePageFrame"

export interface InfoFact {
  label: string
  value: string
  /** Stands around a fact that opens something, which then has the accent and a chevron. */
  around?: (fact: ReactElement) => ReactNode
}

/** From this width on there is room for three columns. */
const THREE_FROM = 480
const GAP = { across: 16, down: 18 } as const

/**
 * Two columns, three on a wide page, and one with very large text. `width` is the column that they
 * stand in, where that is not the page's or the half's whole width.
 */
export function InfoColumns({
  facts,
  width: own,
}: {
  facts: readonly InfoFact[]
  width?: number
}) {
  const frame = usePageFrame()
  const width = own ?? frame.width
  const bigWords = useBigWords()
  const columns = bigWords ? 1 : width >= THREE_FROM ? 3 : 2
  const cell = Math.floor((width - GAP.across * (columns - 1)) / columns)
  return (
    <View
      className="flex-row flex-wrap"
      style={{ columnGap: GAP.across, rowGap: GAP.down }}
    >
      {facts.map(({ around, ...fact }) => (
        <View key={fact.label} style={{ width: cell }}>
          {around ? around(<Fact {...fact} opens />) : <Fact {...fact} />}
        </View>
      ))}
    </View>
  )
}

function Fact({
  label,
  value,
  opens = false,
}: Omit<InfoFact, "around"> & { opens?: boolean }) {
  const tone = useTone()
  // The chevron stands beside the words, also where they wrap.
  const { style: width, onRoom, ...measured } = useWordsWidth(value)
  return (
    <View accessible accessibilityLabel={`${label}, ${value}`}>
      <Text
        variant="second"
        className="font-medium"
        style={{ color: tone.ink }}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View className="flex-row items-center gap-[5px]" onLayout={onRoom}>
        <Text
          variant="second"
          className="shrink"
          style={[{ color: opens ? tone.accent : tone.quiet }, width]}
          numberOfLines={3}
          {...measured}
        >
          {value}
        </Text>
        {opens ? (
          <SFIcon
            name="chevron.right"
            size={12}
            color={tone.quiet}
            fallback={ChevronRight}
          />
        ) : null}
      </View>
    </View>
  )
}
