// LOFI-FORK: the field over the bookcase that finds a book by its title or author (see docs/PLAN.md
// BS5, FORK.md).
import { CircleX, Search } from "lucide-react-native"
import { View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { Icon } from "@/components/ui/icon"
import { Input } from "@/components/ui/input"
import { PressableScale } from "@/podcasts/PressableScale"
import { usePageFrame } from "@/podcasts/usePageFrame"

/** Larger, iOS shrinks the placeholder to fit and it sinks to the field's lower edge. */
const MAX_SCALE = 1.5

export function BookcaseSearch({
  term,
  onTerm,
}: {
  term: string
  onTerm: (term: string) => void
}) {
  const tone = useTone()
  const { left, right } = usePageFrame()
  return (
    <View style={{ paddingLeft: left, paddingRight: right }}>
      <View
        className="flex-row items-center gap-2 rounded-full pl-4"
        style={{ minHeight: BUTTON.height, backgroundColor: tone.card }}
      >
        <Icon as={Search} size={18} color={tone.quiet} />
        <Input
          className="min-h-11 flex-1 rounded-none bg-transparent px-0 dark:bg-transparent"
          style={{ color: tone.ink }}
          placeholder="Title or author"
          placeholderTextColor={tone.quiet}
          maxFontSizeMultiplier={MAX_SCALE}
          value={term}
          onChangeText={onTerm}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="never"
          accessibilityLabel="Find a book by its title or author"
        />
        {term !== "" ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Clear the search"
            onPress={() => onTerm("")}
          >
            <View className="size-12 items-center justify-center">
              <Icon as={CircleX} size={18} color={tone.quiet} />
            </View>
          </PressableScale>
        ) : null}
      </View>
    </View>
  )
}
