// LOFI-FORK: a book's title and the one quiet line under it (see FORK.md).
import { BookOpen, Check, CircleAlert } from "lucide-react-native"
import { View } from "react-native"
import Svg from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { type Tone } from "@/apple-look/tone"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"

import { Ring } from "./Ring"
import { TILE_MOST } from "./bookSizes"
import { type TileWords } from "./tileWords"

const SIGN = 12

/** The ring of a download, the mark of one that failed, or the check of a book that is read. */
export function Sign({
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
 * The title on up to two lines and the quiet line right under it. Under a cover both are small, and
 * the tile keeps their room (`underCover()`). In a `row` beside it the title is larger, and among the
 * results of a search as light as those of Podcasts. `tone` is for a page in a cover's colour. It is
 * handed down because asking for it costs a little, and a grid has a hundred books.
 */
export function BookWords({
  title,
  words: { text, sign },
  marked = false,
  place = "tile",
  tone,
}: {
  title: string
  words: TileWords
  /** A small book after the quiet words: this one is only a text, where most can be heard. */
  marked?: boolean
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
        maxFontSizeMultiplier={row ? 1.8 : TILE_MOST}
      >
        {title}
      </Text>
      {text || marked ? (
        <View className="flex-row items-center gap-1">
          {sign ? <Sign sign={sign} tone={tone} /> : null}
          {text ? (
            <Text
              variant={row ? "second" : "caption"}
              className="text-muted-foreground shrink"
              style={[
                { fontVariant: ["tabular-nums"] },
                tone ? { color: tone.quiet } : null,
              ]}
              numberOfLines={1}
              maxFontSizeMultiplier={row ? 1.8 : TILE_MOST}
            >
              {text}
            </Text>
          ) : null}
          {marked ? (
            <Icon
              as={BookOpen}
              size={SIGN + 3}
              className="text-muted-foreground"
              {...(tone ? { color: tone.quiet } : {})}
            />
          ) : null}
        </View>
      ) : null}
    </>
  )
}
