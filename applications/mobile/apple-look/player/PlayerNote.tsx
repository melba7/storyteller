// LOFI-FORK: one line in a player that says what just happened (see FORK.md).
import { type LucideIcon } from "lucide-react-native"
import { Pressable, View } from "react-native"
import { type SFSymbol } from "sf-symbols-typescript"

import { Text } from "@/components/ui/text"
import { SFIcon } from "@/podcasts/SFIcon"
import { tap } from "@/podcasts/haptics"

import { usePlayerColors } from "./PlayerGround"
import { NOTE_HEIGHT } from "./noteLook"
import { AD_COLOR } from "./playerColors"

export interface NoteAction {
  label: string
  /** What VoiceOver reads, when it is more than the word. */
  accessibilityLabel?: string
  onPress: () => void
}

/**
 * "Skipped a 33 s ad  Undo": a quiet pill in the row of the times. It never moves a control,
 * because the row is there with and without it.
 */
export function PlayerNote({
  symbol,
  fallback,
  ad = false,
  words,
  lines = 1,
  accessibilityLabel,
  onPress,
  actions = [],
}: {
  symbol?: SFSymbol
  fallback?: LucideIcon
  /** The symbol is amber: it is about an ad. */
  ad?: boolean
  words: string
  /** Two for a sentence without buttons, such as an error. */
  lines?: 1 | 2
  accessibilityLabel?: string
  /** The words themselves can be a button. */
  onPress?: () => void
  actions?: readonly NoteAction[]
}) {
  const colors = usePlayerColors()
  return (
    <View
      className="max-w-full flex-row items-center rounded-full px-3"
      style={{ minHeight: NOTE_HEIGHT, backgroundColor: colors.rest }}
    >
      <Pressable
        className="shrink flex-row items-center gap-1.5 active:opacity-60"
        disabled={!onPress}
        accessible
        accessibilityRole={onPress ? "button" : "text"}
        accessibilityLabel={accessibilityLabel ?? words}
        onPress={onPress}
        hitSlop={{ top: 7, bottom: 7 }}
      >
        {symbol && fallback ? (
          <SFIcon
            name={symbol}
            size={12}
            color={ad ? AD_COLOR : colors.tint}
            fallback={fallback}
          />
        ) : null}
        <Text
          variant="caption"
          className="shrink"
          style={{ color: colors.ink, fontVariant: ["tabular-nums"] }}
          numberOfLines={lines}
          maxFontSizeMultiplier={1.2}
        >
          {words}
        </Text>
      </Pressable>
      {actions.map((action) => (
        <Pressable
          key={action.label}
          className="justify-center pl-3.5 active:opacity-60"
          hitSlop={{ top: 7, bottom: 7, right: 6 }}
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel ?? action.label}
          onPress={() => {
            tap()
            action.onPress()
          }}
        >
          <Text
            variant="pill"
            style={{ color: ad ? AD_COLOR : colors.ink }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}
