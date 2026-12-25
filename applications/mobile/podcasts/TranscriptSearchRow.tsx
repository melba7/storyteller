// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { ChevronDown, ChevronUp, CircleX, Search } from "lucide-react-native"
import { TextInput, View } from "react-native"
import Animated, { FadeIn, FadeOut } from "react-native-reanimated"

import { MOVE } from "@/apple-look/look"
import { PlayerButton } from "@/apple-look/player/PlayerButton"
import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { pillColor } from "@/apple-look/player/playerColors"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { HEAD, type TranscriptFrame } from "@/modules/podcasts/transcriptFrame"

import { SFIcon } from "./SFIcon"

/**
 * The search field at the head of the words. While something is searched it says how many lines
 * have it, with an arrow to the one before and the one after. On a narrow iPhone, or with large
 * text, these stand on a line of their own, so that the field keeps room for the words.
 */
export function TranscriptSearchRow({
  place,
  ends,
  query,
  onQuery,
  matches,
  current,
  onStep,
  onEnd,
}: {
  place: TranscriptFrame["field"]
  /** It has a button that ends the search. Elsewhere the lit Search button does. */
  ends: boolean
  query: string
  onQuery: (query: string) => void
  /** The indexes of the matching lines, and the one being looked at. */
  matches: readonly number[]
  current: number | null
  onStep: (direction: 1 | -1) => void
  /** Puts the field away. */
  onEnd: () => void
}) {
  const colors = usePlayerColors()
  const nothing = matches.length === 0
  const controls =
    query.trim() === "" ? null : (
      <View className="flex-row items-center">
        <Text
          variant="second"
          style={{ color: colors.tint, fontVariant: ["tabular-nums"] }}
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
          accessibilityLiveRegion="polite"
        >
          {nothing
            ? "None"
            : `${Math.max(0, matches.indexOf(current ?? -1)) + 1} of ${matches.length}`}
        </Text>
        {([-1, 1] as const).map((direction) => (
          <View
            key={direction}
            style={{ opacity: nothing ? 0.4 : 1 }}
            pointerEvents={nothing ? "none" : "auto"}
          >
            <PlayerButton
              label={direction < 0 ? "Previous match" : "Next match"}
              onPress={() => onStep(direction)}
              width={44}
              disc={40}
              haptic="pick"
            >
              <Icon
                as={direction < 0 ? ChevronUp : ChevronDown}
                size={20}
                color={colors.ink}
              />
            </PlayerButton>
          </View>
        ))}
      </View>
    )
  return (
    <Animated.View
      entering={FadeIn.duration(MOVE.quick)}
      exiting={FadeOut.duration(MOVE.quick)}
      className="absolute"
      style={{ left: place.left, top: place.top, width: place.width }}
    >
      <View
        className={`flex-row items-center gap-2 rounded-full pl-4 ${ends ? "" : "pr-1"}`}
        style={{ height: HEAD, backgroundColor: pillColor(colors) }}
      >
        <Icon as={Search} size={17} color={colors.tint} />
        <TextInput
          autoFocus
          className="h-full flex-1 text-[16.99px]"
          style={{ color: colors.ink }}
          placeholder="Search the transcript"
          placeholderTextColor={colors.tint}
          selectionColor={colors.ink}
          // Larger, iOS shrinks the placeholder to fit and it sinks to the field's lower edge.
          maxFontSizeMultiplier={1.5}
          value={query}
          onChangeText={onQuery}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel="Search the transcript"
        />
        {place.twoLines ? null : controls}
        {ends ? (
          <PlayerButton
            label="End the search"
            onPress={onEnd}
            width={44}
            disc={40}
            haptic="pick"
          >
            {/* Not the cross that closes the page beside it. */}
            <SFIcon
              name="xmark.circle.fill"
              size={18}
              color={colors.tint}
              fallback={CircleX}
              filled
            />
          </PlayerButton>
        ) : null}
      </View>
      {place.twoLines ? (
        <View className="h-12 flex-row justify-end">{controls}</View>
      ) : null}
    </Animated.View>
  )
}
