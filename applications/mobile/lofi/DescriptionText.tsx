// LOFI-FORK: a book's description as ordinary text (see FORK.md). Upstream draws it as a small web
// page (components/BookDescription.tsx), which shows up to three seconds after the rest of the
// page and does not follow the phone's text size.
import { Linking, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { Text } from "@/components/ui/text"

import { type DescriptionRun, descriptionBlocks } from "./descriptionBlocks"

function open(url: string) {
  // A link the phone can't open is ignored; there is nothing useful to tell the reader.
  Linking.openURL(url).catch(() => {})
}

function Run({ text, bold, italic, link }: DescriptionRun) {
  const tone = useTone()
  const look = `${bold ? "font-semibold" : ""}${italic ? " italic" : ""}`
  return link ? (
    <Text
      variant="second"
      className={`${look} underline`}
      style={{ color: tone.accent }}
      accessibilityRole="link"
      onPress={() => {
        open(link)
      }}
    >
      {text}
    </Text>
  ) : (
    <Text variant="second" className={look} style={{ color: tone.ink }}>
      {text}
    </Text>
  )
}

/** The whole text with its paragraphs and lists, in the colours of the page it stands on. */
export function DescriptionText({ description }: { description: string }) {
  const { ink } = useTone()
  return (
    <View className="gap-2.5 self-stretch">
      {descriptionBlocks(description).map(({ mark, runs }, index) => {
        const text = (
          <Text
            key={index}
            variant="second"
            selectable
            className="shrink"
            style={{ color: ink }}
          >
            {runs.map((run, place) => (
              <Run key={place} {...run} />
            ))}
          </Text>
        )
        return mark ? (
          <View key={index} className="flex-row gap-2">
            <Text variant="second" style={{ color: ink }}>
              {mark}
            </Text>
            {text}
          </View>
        ) : (
          text
        )
      })}
    </View>
  )
}
