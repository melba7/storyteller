// LOFI-FORK: a book's title and the one quiet line under it (see FORK.md).
import { Check, CircleAlert, Headphones } from "lucide-react-native"
import { View } from "react-native"
import Svg from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { type Tone } from "@/apple-look/tone"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { cn } from "@/lib/utils"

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
 * Under a cover the title is small, and it and the line under it have one line each, so that all
 * rows of a grid are equally high (`underCover()`). In a `row` beside it, it is larger, and among the
 * results of a search as light as those of Podcasts. `tone` is for a page in a cover's colour. It is
 * handed down because asking for it costs a little, and a grid has a hundred books.
 */
export function BookWords({
  title,
  words: { text, sign },
  sound = false,
  place = "tile",
  tone,
}: {
  title: string
  words: TileWords
  /** A small sign at the end of the second line says that the book can be heard. */
  sound?: boolean
  place?: keyof typeof TITLES
  tone?: Tone | undefined
}) {
  const row = place !== "tile"
  return (
    <>
      <Text
        variant={TITLES[place]}
        style={tone ? { color: tone.ink } : null}
        numberOfLines={row ? 2 : 1}
        maxFontSizeMultiplier={row ? 1.8 : TILE_MOST}
      >
        {title}
      </Text>
      {text || !row ? (
        <View className="flex-row items-center gap-1">
          {sign ? <Sign sign={sign} tone={tone} /> : null}
          <Text
            variant={row ? "second" : "caption"}
            className={cn("text-muted-foreground", sound ? "flex-1" : "shrink")}
            style={[
              { fontVariant: ["tabular-nums"] },
              tone ? { color: tone.quiet } : null,
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={row ? 1.8 : TILE_MOST}
          >
            {/* An empty line keeps its height. */}
            {text || "\u00a0"}
          </Text>
          {sound ? (
            <Icon
              as={Headphones}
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
