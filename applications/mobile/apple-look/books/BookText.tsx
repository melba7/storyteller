// LOFI-FORK: what a book is about, on its page (see docs/POLISH-DESIGN.md, FORK.md).
import { useMemo, useState } from "react"
import { Pressable, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"
import { DescriptionText } from "@/lofi/DescriptionText"
import { descriptionBlocks } from "@/lofi/descriptionBlocks"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { mayBeLonger } from "./pageLayout"

/** The first lines of the text. "More" at their end opens all of it, with its paragraphs. */
export function BookText({
  description,
  lines,
}: {
  description: string
  /** How many lines stand there before it is opened. */
  lines: number
}) {
  const tone = useTone()
  const { width } = usePageFrame()
  const words = useMemo(
    () =>
      descriptionBlocks(description)
        .map(({ mark, runs }) =>
          [mark, ...runs.map(({ text }) => text)].filter(Boolean).join(" "),
        )
        .join(" ")
        .replace(/\s+/g, " "),
    [description],
  )
  const [open, setOpen] = useState(false)
  // How many lines there are is known when the whole text was laid out once, unseen. Until then a
  // guess from its length stands, so that "More" does not come in late. After a fold the lines are
  // longer or shorter, so what was counted before says nothing about them.
  const [counted, setCounted] = useState({ words: "", width: 0, lines: 0 })
  const long =
    counted.words === words && counted.width === width
      ? counted.lines > lines
      : mayBeLonger(words, width, lines)
  if (words === "") return null
  if (open || !long) return <DescriptionText description={description} />
  return (
    <View>
      <Text
        variant="second"
        style={{ color: tone.ink }}
        ellipsizeMode="clip"
        numberOfLines={lines}
        onPress={() => setOpen(true)}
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
        onTextLayout={({ nativeEvent }) =>
          setCounted({ words, width, lines: nativeEvent.lines.length })
        }
      >
        {words}
      </Text>
      <Pressable
        className="absolute right-0 bottom-0 flex-row active:opacity-60"
        hitSlop={{ top: 12, bottom: 12, left: 0, right: 12 }}
        accessibilityRole="button"
        accessibilityLabel="Show more of the text"
        onPress={() => setOpen(true)}
      >
        <View
          style={{
            width: 48,
            backgroundImage: `linear-gradient(90deg, ${clear(tone.page)}, ${tone.page})`,
          }}
        />
        <Text
          variant="second"
          className="pl-1 font-semibold"
          style={{ color: tone.accent, backgroundColor: tone.page }}
        >
          More
        </Text>
      </Pressable>
    </View>
  )
}

/** The page's colour with nothing of it to see. "transparent" would go by way of grey. */
const clear = (page: string) => page.replace(/^rgb\((.*)\)$/, "rgba($1, 0)")
