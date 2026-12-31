// LOFI-FORK: a source of an "Ask anything" answer, read in its place before going there (see FORK.md).
import { View } from "react-native"

import { Button } from "@/components/ui/button"
import { Text } from "@/components/ui/text"

import { type Passage, passageAround } from "./askBook"
import { type Place } from "./bookSearch"

/**
 * The passage with a paragraph or so before and after it, and the way to that place in the book.
 * Nothing after the reader's place (`upTo`) is shown.
 */
export function AskSource({
  text,
  passage,
  upTo,
  onGo,
}: {
  /** The words of the passage's chapter. */
  text: string
  passage: Passage
  upTo: Place | null
  onGo: () => void
}) {
  const to = upTo && upTo.chapter === passage.chapter ? upTo.end : Infinity
  const { before, passage: words, after } = passageAround(text, passage, to)
  return (
    <View className="bg-muted gap-2 rounded-2xl p-3">
      <Text variant="body" selectable>
        <Text variant="body" className="text-muted-foreground">
          {before}
        </Text>
        {words}
        <Text variant="body" className="text-muted-foreground">
          {after}
        </Text>
      </Text>
      <Button
        variant="ghost"
        className="self-start"
        accessibilityHint="Goes to this place in the book. Back to Previous Position brings you back."
        onPress={onGo}
      >
        <Text variant="rowTitle" className="text-primary">
          Go to This Place
        </Text>
      </Button>
    </View>
  )
}
