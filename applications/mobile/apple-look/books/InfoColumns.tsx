// LOFI-FORK: facts in columns, as Apple Podcasts has them under "Information" (see
// docs/POLISH-DESIGN.md, FORK.md).
import { ChevronRight } from "lucide-react-native"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { useFontScale } from "@/apple-look/useFontScale"
import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { useBigWords } from "@/podcasts/useBigWords"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { PageLinks } from "./PageLinks"
import { type InfoRow } from "./bookPage"
import { INFO, factWidth } from "./pageLayout"

/**
 * Each fact is its label over one line. The short ones stand three beside each other, and names that
 * need more room, and all that can be many, have a row of their own.
 */
export function InfoColumns({ facts }: { facts: readonly InfoRow[] }) {
  const { width } = usePageFrame()
  const scale = useFontScale()
  return (
    <View
      className="flex-row flex-wrap"
      style={{ columnGap: INFO.across, rowGap: INFO.down }}
    >
      {facts.map((fact) => (
        // What a finger can touch, and iOS's menu, are as wide as the words.
        <View
          key={fact.label}
          className="items-start"
          style={{ width: factWidth(fact, { width, scale }) }}
        >
          {fact.links ? (
            <PageLinks
              links={fact.links}
              label={`Open ${fact.label.toLowerCase()}`}
              style={WITHIN}
            >
              <Fact {...fact} />
            </PageLinks>
          ) : (
            <Fact {...fact} />
          )}
        </View>
      ))}
    </View>
  )
}

/** Without it a name that is cut keeps its width, and its chevron stands past the margin. */
const WITHIN = { maxWidth: "100%" } as const

/** One that opens something has the accent, and a chevron right after its last word. */
function Fact({ label, value, said = value, links }: InfoRow) {
  const tone = useTone()
  const bigWords = useBigWords()
  return (
    <View accessible accessibilityLabel={`${label}, ${said}`}>
      <Text
        variant="second"
        className="font-medium"
        style={{ color: tone.ink }}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View className="flex-row items-center" style={{ gap: INFO.before }}>
        <Text
          variant="second"
          className="shrink"
          style={{ color: links ? tone.accent : tone.quiet }}
          // With very large text one line has room for a word or two.
          numberOfLines={bigWords ? 3 : 1}
        >
          {value}
        </Text>
        {links ? (
          <SFIcon
            name="chevron.right"
            size={INFO.chevron}
            color={tone.quiet}
            fallback={ChevronRight}
          />
        ) : null}
      </View>
    </View>
  )
}
