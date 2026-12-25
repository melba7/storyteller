// LOFI-FORK: what a show is about, under its picture (see docs/POLISH-DESIGN.md, FORK.md).
import { useRouter, useSegments } from "expo-router"
import { ChevronRight } from "lucide-react-native"
import { useState } from "react"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { type Rgb } from "@/apple-look/tone"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { publisherHref, pushOnce, timedPress } from "@/modules/podcasts/routes"
import { fitsTwoLines } from "@/modules/podcasts/showPage"

const clear = (page: Rgb) => `rgba(${page.join(", ")}, 0)`

/** Two lines about the show. "More" at their end opens the rest. */
export function ShowWords({
  words,
  page,
  width,
}: {
  words: string
  page: Rgb
  /** How wide the column of words is. */
  width: number
}) {
  const tone = useTone()
  const [open, setOpen] = useState(false)
  // How many lines there are is known when the whole text was laid out once, unseen. Until then a
  // guess from its length stands, so that "More" doesn't come in late.
  const [counted, setCounted] = useState({ words: "", lines: 0 })
  const long =
    counted.words === words ? counted.lines > 2 : !fitsTwoLines(words, width)
  const cut = long && !open
  return (
    <View>
      <Text
        variant="second"
        style={{ color: tone.ink }}
        ellipsizeMode="clip"
        {...(open ? {} : { numberOfLines: 2 })}
        onPress={long ? () => setOpen(!open) : undefined}
        suppressHighlighting
      >
        {words}
      </Text>
      <Text
        variant="second"
        className="absolute inset-x-0 top-0 opacity-0"
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onTextLayout={({ nativeEvent: { lines } }) =>
          setCounted({ words, lines: lines.length })
        }
      >
        {words}
      </Text>
      {cut ? (
        <Pressable
          className="absolute right-0 bottom-0 flex-row active:opacity-60"
          hitSlop={{ top: 11, bottom: 11, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Show more of the description"
          onPress={() => setOpen(true)}
        >
          <View
            style={{
              width: 40,
              backgroundImage: `linear-gradient(90deg, ${clear(page)}, ${tone.page})`,
            }}
          />
          <Text
            variant="second"
            className="pl-1 font-semibold"
            style={{ color: tone.ink, backgroundColor: tone.page }}
          >
            More
          </Text>
        </Pressable>
      ) : null}
      {long && open ? (
        <Pressable
          className="self-end active:opacity-60"
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Show less of the description"
          onPress={() => setOpen(false)}
        >
          <Text
            variant="second"
            className="font-semibold"
            style={{ color: tone.ink }}
          >
            Less
          </Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/** Two lines of words and the facts under them, as high as the real ones. */
export function WordsShape() {
  const { card } = useTone()
  return (
    <View className="gap-2.5 py-1" accessible accessibilityLabel="Loading">
      {(["100%", "72%", "46%"] as const).map((long) => (
        <View
          key={long}
          className="h-3 rounded-full"
          style={{ width: long, backgroundColor: card }}
        />
      ))}
    </View>
  )
}

/** From this width on the publisher stands in one line with the other facts. */
const ONE_LINE_FROM = 480

/**
 * What the show is about and how often it comes, then its publisher, whose name opens the
 * publisher's page and is cut off where it is too long. In a narrow column the publisher has a line
 * of its own, as in Apple's app.
 */
export function ShowFacts({
  facts,
  publisher,
  width,
}: {
  facts: readonly string[]
  publisher: string | null
  width: number
}) {
  const tone = useTone()
  const router = useRouter()
  const segments = useSegments()
  const oneLine = width >= ONE_LINE_FROM
  const words = facts.join(" · ")
  if (words === "" && !publisher) return null
  return (
    <View className={oneLine ? "flex-row items-center" : ""}>
      {words ? (
        <Text variant="caption" style={{ color: tone.facts }}>
          {oneLine && publisher ? `${words} · ` : words}
        </Text>
      ) : null}
      {publisher ? (
        <Pressable
          className="max-w-full flex-row items-center gap-1.5 self-start active:opacity-60"
          // What a finger can touch is 44 high and reaches over the lines before and after it.
          style={{
            minHeight: BUTTON.touch,
            marginTop: words && !oneLine ? -6 : -12,
            marginBottom: -12,
            flexShrink: 1,
          }}
          accessibilityRole="link"
          accessibilityLabel={`${publisher}, publisher`}
          onPress={timedPress(() =>
            pushOnce(router, publisherHref(segments, publisher)),
          )}
        >
          <Text
            variant="caption"
            className="shrink"
            style={{ color: tone.facts }}
            numberOfLines={1}
          >
            {publisher}
          </Text>
          <Icon
            as={ChevronRight}
            size={14}
            strokeWidth={2.5}
            color={tone.facts}
          />
        </Pressable>
      ) : null}
    </View>
  )
}
