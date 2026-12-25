// LOFI-FORK: a book's title and the one quiet line under it (see FORK.md).
import { Check, CircleAlert } from "lucide-react-native"
import { View } from "react-native"
import Svg from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { type Tone } from "@/apple-look/tone"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"

import { Ring } from "./Ring"
import { type TileWords } from "./tileWords"

const SIGN = 12

/** The ring of a download, the mark of one that failed, or the check of a book that is read. */
function Sign({
  sign,
  tone,
}: {
  sign: NonNullable<TileWords["sign"]>
  tone: Tone | undefined
}) {
  const [track, fill] = useCSSVariable([
    "--color-border",
    "--color-primary",
  ]) as [string, string]
  if (sign === "read" || sign === "failed") {
    return (
      <Icon
        as={sign === "read" ? Check : CircleAlert}
        size={SIGN + 1}
        strokeWidth={sign === "read" ? 3 : 2.5}
        className="text-muted-foreground"
        {...(tone ? { color: tone.quiet } : {})}
      />
    )
  }
  return (
    <Svg width={SIGN} height={SIGN}>
      <Ring
        side={SIGN}
        width={2}
        part={sign.ring}
        track={tone?.line ?? track}
        fill={tone?.ink ?? fill}
      />
    </Svg>
  )
}

const TITLES = {
  tile: "coverName",
  row: "cardTitle",
  result: "second",
} as const

/**
 * Under a cover the title is small. In a `row` beside it, it is larger, and among the results of a
 * search as light as those of Podcasts. `tone` is for a page in a cover's colour. It is handed down
 * because asking for it costs a little, and a grid has a hundred books.
 */
export function BookWords({
  title,
  words: { text, sign },
  place = "tile",
  tone,
}: {
  title: string
  words: TileWords
  place?: keyof typeof TITLES
  tone?: Tone | undefined
}) {
  const row = place !== "tile"
  return (
    <>
      <Text
        variant={TITLES[place]}
        style={tone ? { color: tone.ink } : null}
        numberOfLines={2}
        maxFontSizeMultiplier={row ? 1.8 : 1.4}
      >
        {title}
      </Text>
      {text ? (
        <View className="flex-row items-center gap-1">
          {sign ? <Sign sign={sign} tone={tone} /> : null}
          <Text
            variant={row ? "second" : "caption"}
            className="text-muted-foreground shrink"
            style={[
              { fontVariant: ["tabular-nums"] },
              tone ? { color: tone.quiet } : null,
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={row ? 1.8 : 1.4}
          >
            {text}
          </Text>
        </View>
      ) : null}
    </>
  )
}
