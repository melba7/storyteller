// LOFI-FORK: what the Books player says when it has nothing to play, with the ways on (see FORK.md).
import { View } from "react-native"

import { MainPill, WordButton } from "@/apple-look/Buttons"
import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { ROW, WORDS_MAX_SCALE } from "@/apple-look/player/playerPlan"
import { Text } from "@/components/ui/text"

/** For the frame's `track`: a sentence in the track's place, as high as that. */
export function TroubleWords({ words }: { words: string }) {
  const colors = usePlayerColors()
  return (
    <View
      className="justify-center"
      style={{ height: ROW.track + ROW.times - ROW.timesOver }}
    >
      <Text
        variant="second"
        style={{ color: colors.tint }}
        maxFontSizeMultiplier={WORDS_MAX_SCALE}
      >
        {words}
      </Text>
    </View>
  )
}

interface Way {
  label: string
  onPress: () => void
}

/** For the frame's `transport`: the main way on, and another one beside it. */
export function TroubleWays({ main, other }: { main: Way; other?: Way }) {
  return (
    <View className="flex-row items-center gap-6">
      <MainPill
        label={main.label}
        accessibilityLabel={main.label}
        onPress={main.onPress}
        snug
      />
      {other ? (
        <WordButton
          label={other.label}
          accessibilityLabel={other.label}
          onPress={other.onPress}
        />
      ) : null}
    </View>
  )
}
