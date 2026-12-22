// LOFI-FORK: a book's description as ordinary text (see FORK.md). Upstream draws it as a small web
// page (components/BookDescription.tsx), which shows up to three seconds after the rest of the
// page and does not follow the phone's text size.
import { Linking, View } from "react-native"

import { Text } from "@/components/ui/text"

import { type DescriptionRun, descriptionBlocks } from "./descriptionBlocks"

const TEXT = "text-[17px] leading-7"

function open(url: string) {
  // A link the phone can't open is ignored; there is nothing useful to tell the reader.
  Linking.openURL(url).catch(() => {})
}

function Run({ text, bold, italic, link }: DescriptionRun) {
  const look = `${TEXT}${bold ? " font-semibold" : ""}${italic ? " italic" : ""}`
  return link ? (
    <Text
      className={`${look} text-link`}
      accessibilityRole="link"
      onPress={() => {
        open(link)
      }}
    >
      {text}
    </Text>
  ) : (
    <Text className={look}>{text}</Text>
  )
}

export function DescriptionText({ description }: { description: string }) {
  return (
    <View className="gap-3 self-stretch">
      {descriptionBlocks(description).map(({ mark, runs }, index) => {
        const text = (
          <Text key={index} selectable className={`${TEXT} shrink`}>
            {runs.map((run, place) => (
              <Run key={place} {...run} />
            ))}
          </Text>
        )
        return mark ? (
          <View key={index} className="flex-row gap-2">
            <Text className={TEXT}>{mark}</Text>
            {text}
          </View>
        ) : (
          text
        )
      })}
    </View>
  )
}
