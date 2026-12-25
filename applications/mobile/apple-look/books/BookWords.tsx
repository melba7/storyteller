// LOFI-FORK: a book's title and the one quiet line under it (see FORK.md).
import { Check } from "lucide-react-native"
import { View } from "react-native"
import Svg from "react-native-svg"
import { useCSSVariable } from "uniwind"

import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"

import { Ring } from "./Ring"
import { type TileWords } from "./tileWords"

const SIGN = 12

/** The ring of a download, or the check of a book that is read. */
function Sign({ sign }: { sign: NonNullable<TileWords["sign"]> }) {
  const [track, fill] = useCSSVariable([
    "--color-border",
    "--color-primary",
  ]) as [string, string]
  if (sign === "read") {
    return (
      <Icon
        as={Check}
        size={SIGN + 1}
        strokeWidth={3}
        className="text-muted-foreground"
      />
    )
  }
  return (
    <Svg width={SIGN} height={SIGN}>
      <Ring side={SIGN} width={2} part={sign.ring} track={track} fill={fill} />
    </Svg>
  )
}

/** Under a cover the title is small and has two lines. In a `row` beside it, it is larger. */
export function BookWords({
  title,
  words: { text, sign },
  row = false,
}: {
  title: string
  words: TileWords
  row?: boolean
}) {
  return (
    <>
      <Text
        variant={row ? "cardTitle" : "coverName"}
        numberOfLines={2}
        maxFontSizeMultiplier={row ? 1.8 : 1.4}
      >
        {title}
      </Text>
      {text ? (
        <View className="flex-row items-center gap-1">
          {sign ? <Sign sign={sign} /> : null}
          <Text
            variant={row ? "second" : "caption"}
            className="text-muted-foreground shrink"
            style={{ fontVariant: ["tabular-nums"] }}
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
